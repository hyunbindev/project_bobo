"use client";

import {useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref} from "react";
import {playbackPosition, type RadioPlayback} from "@/lib/music/radio-room-types";

type AudioSource = { trackId: string; src: string };

const maxBufferedAudioBytes = 24 * 1024 * 1024;
const audioChunkBytes = 256 * 1024;
const maxAudioRetries = 5;
const maxRetryDelayMs = 4000;

class AudioResponseError extends Error {
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

async function requestAudioSource(trackId: string, roomToken: string, signal: AbortSignal): Promise<AudioSource> {
    const preferWebm = Boolean(document.createElement("audio").canPlayType('audio/webm; codecs="opus"'));
    const response = await fetch("/api/music/room/audio", {
        method: "POST",
        headers: {Authorization: `Bearer ${roomToken}`, "Content-Type": "application/json"},
        body: JSON.stringify({trackId, preferWebm}),
        signal,
        cache: "no-store",
    });
    const result = response.headers.get("content-type")?.includes("application/json")
        ? await response.json() as { src?: string; error?: string }
        : null;
    if (!response.ok || !result?.src?.startsWith("/api/music/room/audio?ticket=")) {
        console.warn("[Radio audio] Source request failed", {trackId, status: response.status});
        throw new AudioResponseError(result?.error ?? "음원 서버 응답을 확인하지 못했어요.", response.status);
    }
    return {trackId, src: result.src};
}

async function downloadAudio({trackId, src}: AudioSource, signal: AbortSignal) {
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    let total = 0;
    let contentType: string | null = null;
    do {
        const requestedEnd = Math.min(total || maxBufferedAudioBytes, size + audioChunkBytes) - 1;
        const response = await fetch(src, {
            headers: {Range: `bytes=${size}-${requestedEnd}`},
            cache: "no-store",
            signal,
        });
        const type = response.headers.get("content-type");
        const range = response.headers.get("content-range")?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
        const end = Number(range?.[2]);
        const length = Number(range?.[3]);
        if (response.status !== 206 || !response.body || !type?.startsWith("audio/") ||
            Number(range?.[1]) !== size || length > maxBufferedAudioBytes ||
            end < size || end >= length || end > requestedEnd ||
            (total !== 0 && (total !== length || contentType !== type))) {
            const problem = !response.ok && type?.includes("application/json")
                ? await response.json().catch(() => null) as {
                    error?: unknown;
                    diagnostic?: unknown
                } | null
                : null;
            console.warn("[Radio audio] Buffered response rejected", {
                trackId,
                status: response.status,
                contentType: type,
                diagnostic: problem?.diagnostic
            });
            if (!response.bodyUsed) await response.body?.cancel();
            if (typeof problem?.error === "string") throw new AudioResponseError(problem.error, response.status);
            throw new Error("Invalid buffered audio response");
        }
        total = length;
        contentType = type;
        const reader = response.body.getReader();
        try {
            while (true) {
                const {done, value} = await reader.read();
                if (done) break;
                size += value.byteLength;
                if (size > end + 1) throw new Error("Unexpected audio chunk length");
                chunks.push(new Uint8Array(value));
            }
        } finally {
            await reader.cancel().catch(() => {
            });
            reader.releaseLock();
        }
        if (size !== end + 1) throw new Error("Incomplete audio chunk");
    } while (size < total);
    return new Blob(chunks, {type: contentType ?? ""});
}

export type AudioLoadingState = { trackId: string; loading: boolean };
export type RadioAudioControls = {enableSound: () => void; sync: () => void};

export function RadioAudioPlayer({ref, playback, clockOffsetMs, roomToken, volume, onReady, onEnded, onLoadingChange,
                                    autoplayBlocked, onAutoplayBlockedChange}: {
    ref: Ref<RadioAudioControls>;
    playback: RadioPlayback;
    clockOffsetMs: number;
    roomToken: string;
    volume: number;
    onReady: (preparationId: string, duration: number) => Promise<boolean>;
    onEnded: (id: string, startedAt: number) => void;
    onLoadingChange: (state: AudioLoadingState) => void;
    autoplayBlocked: boolean;
    onAutoplayBlockedChange: (trackId: string, blocked: boolean) => void;
}) {
    const audio = useRef<HTMLAudioElement>(null);
    const playAttempt = useRef(0);
    const reportedPreparation = useRef<string | null>(null);
    const [source, setSource] = useState<AudioSource | null>(null);
    const [bufferRequest, setBufferRequest] = useState<AudioSource | null>(null);
    const [buffered, setBuffered] = useState<{ source: AudioSource; url: string } | null>(null);
    const [readyMediaUrl, setReadyMediaUrl] = useState<string>();
    const [failure, setFailure] = useState<{ trackId: string; message: string } | null>(null);
    const [attempt, setAttempt] = useState({retries: 0, delay: 0});
    const failedAttempt = useRef<typeof attempt | null>(null);
    const trackId = playback.track.id;
    const activeSource = source?.trackId === trackId ? source : null;
    const buffering = Boolean(activeSource && bufferRequest === activeSource);
    const mediaUrl = buffering ? (buffered?.source === activeSource ? buffered?.url : undefined) : activeSource?.src;
    const failureMessage = failure?.trackId === trackId ? failure.message : null;
    const loading = !failureMessage && (!mediaUrl || mediaUrl !== readyMediaUrl || Boolean(playback.preparationId));

    useEffect(() => {
        onLoadingChange({trackId, loading});
    }, [onLoadingChange, trackId, loading]);

    function resetMedia() {
        playAttempt.current++;
        setSource(null);
        setBufferRequest(null);
        setBuffered(null);
        setReadyMediaUrl(undefined);
    }

    function retryOrFail(message: string, permanentFailure = false) {
        if (failedAttempt.current === attempt) return;
        failedAttempt.current = attempt;
        resetMedia();
        if (permanentFailure || attempt.retries >= maxAudioRetries) {
            setFailure({trackId, message});
            return;
        }
        setAttempt({retries: attempt.retries + 1, delay: Math.min(500 * 2 ** attempt.retries, maxRetryDelayMs)});
    }

    const recoverFromRequest = useEffectEvent(retryOrFail);
    useEffect(() => {
        const controller = new AbortController();

        async function requestSource() {
            try {
                const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
                const nextSource = await requestAudioSource(trackId, roomToken, signal);
                if (!controller.signal.aborted) {
                    setFailure(null);
                    onAutoplayBlockedChange(trackId, false);
                    setSource(nextSource);
                }
            } catch (error: unknown) {
                if (!controller.signal.aborted) {
                    const permanent = error instanceof AudioResponseError && [400, 401, 403, 409].includes(error.status);
                    recoverFromRequest(error instanceof AudioResponseError ? error.message : "음원 서버에 연결하지 못했어요.", permanent);
                }
            }
        }

        const timer = window.setTimeout(() => void requestSource(), attempt.delay);
        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [roomToken, trackId, attempt, onAutoplayBlockedChange]);

    useEffect(() => {
        if (!bufferRequest || bufferRequest !== activeSource) return;
        const controller = new AbortController();
        let url: string | undefined;
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]);
        void downloadAudio(bufferRequest, signal).then((blob) => {
            if (controller.signal.aborted) return;
            url = URL.createObjectURL(blob);
            setBuffered({source: bufferRequest, url});
        }).catch((error: unknown) => {
            if (controller.signal.aborted) return;
            console.warn("[Radio audio] Buffered audio load failed", {trackId: bufferRequest.trackId});
            recoverFromRequest(error instanceof AudioResponseError ? error.message : "음원을 불러오지 못했어요.");
        });
        return () => {
            controller.abort();
            if (url) URL.revokeObjectURL(url);
        };
    }, [activeSource, bufferRequest, roomToken]);

    useEffect(() => {
        if (audio.current) audio.current.volume = volume;
    }, [mediaUrl, volume]);

    function align(force = false, startFromGesture = false) {
        const element = audio.current;
        if (!element || !activeSource) return;
        const hasMetadata = element.readyState >= HTMLMediaElement.HAVE_METADATA;
        if (!hasMetadata && !startFromGesture) return;
        const preparationId = playback.preparationId;
        if (preparationId) {
            if (element.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA && reportedPreparation.current !== preparationId) {
                reportedPreparation.current = preparationId;
                void onReady(preparationId, element.duration).then((accepted) => {
                    if (!accepted && reportedPreparation.current === preparationId) reportedPreparation.current = null;
                });
            }
            return;
        }
        const position = playbackPosition(playback, Date.now() + clockOffsetMs);
        const target = Number.isFinite(element.duration) ? Math.min(position, element.duration) : position;
        if (playback.startedAt === null && !startFromGesture) {
            playAttempt.current++;
            element.pause();
            if (Math.abs(element.currentTime - target) > 0.5) element.currentTime = target;
            return;
        }
        if (hasMetadata && Math.abs(element.currentTime - target) > (force || element.paused ? 0.25 : 2.5)) {
            element.currentTime = target;
        }
        if (!element.paused || (autoplayBlocked && !force)) return;
        const id = ++playAttempt.current;
        void element.play().then(() => {
            if (playAttempt.current === id && audio.current === element) onAutoplayBlockedChange(trackId, false);
        }).catch((error: unknown) => {
            if (playAttempt.current !== id || audio.current !== element) return;
            if (error instanceof DOMException && error.name === "NotAllowedError") onAutoplayBlockedChange(trackId, true);
            else if (!(error instanceof DOMException && error.name === "AbortError")) {
                reportMediaFailure(element, error instanceof DOMException ? error.name : undefined);
            }
        });
    }

    function reportMediaFailure(element: HTMLAudioElement, playError?: string) {
        if (element !== audio.current || failedAttempt.current === attempt) return;
        const code = element.error?.code;
        console.warn("[Radio audio] Media playback failed", {trackId, code, playError, buffered: buffering});
        if (activeSource && !buffering) {
            setBufferRequest(activeSource);
            return;
        }
        const message = code === MediaError.MEDIA_ERR_DECODE
            ? "브라우저에서 이 음원 형식을 읽지 못했어요."
            : "음원 스트림을 재생하지 못했어요.";
        retryOrFail(message);
    }

    const sync = useEffectEvent(() => align());
    const recoverFromMediaTimeout = useEffectEvent(() => {
        if (audio.current) reportMediaFailure(audio.current, "TimeoutError");
    });
    useEffect(() => {
        if (!mediaUrl || mediaUrl === readyMediaUrl) return;
        const timer = window.setTimeout(recoverFromMediaTimeout, 20_000);
        return () => window.clearTimeout(timer);
    }, [mediaUrl, readyMediaUrl]);
    useImperativeHandle(ref, () => ({
        enableSound: () => align(true, true),
        sync: () => align(true),
    }));
    useEffect(() => {
        sync();
        const timer = window.setInterval(sync, 5000);
        return () => clearInterval(timer);
    }, [mediaUrl, playback]);

    function retry() {
        resetMedia();
        setFailure(null);
        setAttempt({retries: 0, delay: 0});
    }

    return (
        <>
            {mediaUrl && !failureMessage && (
                <audio key={mediaUrl} ref={audio} src={mediaUrl} preload="auto" hidden
                       onLoadedMetadata={() => align(true)}
                       onCanPlay={() => {
                           setReadyMediaUrl(mediaUrl);
                           align();
                       }}
                       onError={(event) => reportMediaFailure(event.currentTarget)}
                       onEnded={() => {
                           if (playback.startedAt !== null) onEnded(trackId, playback.startedAt);
                       }}/>
            )}
            {failureMessage ? (
                <div className="radio-audio-status">
                    <p className="muted" role="status">{failureMessage}</p>
                    <button type="button" onClick={retry}>다시 시도</button>
                </div>
            ) : null}
        </>
    );
}
