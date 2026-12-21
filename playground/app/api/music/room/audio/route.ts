import { webLogger } from "@/lib/logger";
import { fetchRadioAudio, getRadioAudioGrant, issueRadioAudioTicket, resolveAudioSource } from "@/lib/music/radio-audio-service";
import { currentRadioTrack, getRadioAdmission } from "@/lib/music/radio-room-service";

export const runtime = "nodejs";

const noStore = {"Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer"};

function problem(error: string, status: number, diagnostic?: object, code?: string) {
    return Response.json({
        error,
        code,
        ...(process.env.NODE_ENV === "development" && diagnostic ? {diagnostic} : {}),
    }, {status, headers: noStore});
}

export async function POST(request: Request) {
    if (request.headers.get("sec-fetch-site") === "cross-site") return problem("허용되지 않은 재생 요청이에요.", 403);
    const admission = getRadioAdmission(request);
    if (!admission) return problem("Activity에 다시 연결해 주세요.", 401);
    const body = await request.json().catch(() => null) as {trackId?: unknown; preferWebm?: unknown} | null;
    if (typeof body?.trackId !== "string" || !/^[\da-f-]{36}$/i.test(body.trackId)) {
        return problem("재생할 곡을 확인해 주세요.", 400);
    }
    const track = currentRadioTrack(admission, body.trackId);
    if (!track) return problem("채널에서 재생 중인 곡이 바뀌었어요.", 409);
    const preferWebm = body.preferWebm === true;
    let source;
    try {
        source = await resolveAudioSource(track.videoId, preferWebm);
    } catch (error) {
        const code = (error as NodeJS.ErrnoException | undefined)?.code;
        webLogger.warn({event: "music.radio_audio_resolve_failed", videoId: track.videoId, code}, "라디오 음원 확인 실패");
        return problem(code === "ENOENT" ? "서버에서 yt-dlp를 실행할 수 없어요." : "이 곡의 재생 가능한 음원을 찾지 못했어요.", 502);
    }
    if (request.signal.aborted) return new Response(null, {status: 499});
    const ticket = issueRadioAudioTicket(admission, track.id, source);
    if (!ticket) return problem("채널에서 재생 중인 곡이 바뀌었어요.", 409);
    return Response.json({src: `/api/music/room/audio?ticket=${ticket}`}, {headers: noStore});
}

export async function GET(request: Request) {
    const ticket = new URL(request.url).searchParams.get("ticket");
    const access = ticket && getRadioAudioGrant(ticket);
    if (!access) return problem("이 곡에 대한 재생 권한이 없어요.", 401);

    const range = request.headers.get("range");
    if (range && (!/^bytes=(?:\d{1,16}-\d{0,16}|-\d{1,16})$/.test(range))) {
        return problem("지원되지 않는 재생 구간이에요.", 416);
    }
    try {
        const {source} = access;
        const upstream = await fetchRadioAudio(source.url, range, request.signal);

        const receivedType = upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
        const signedType = source.url.searchParams.get("mime");
        const type = receivedType === "application/octet-stream" && (signedType === "audio/mp4" || signedType === "audio/webm")
            ? signedType
            : receivedType;
        if (upstream.status === 416) {
            const contentRange = upstream.headers.get("content-range");
            await upstream.body?.cancel();
            return new Response(null, {status: 416, headers: contentRange ? {...noStore, "Content-Range": contentRange} : noStore});
        }
        if (!upstream.ok || !upstream.body || !type?.startsWith("audio/")) {
            await upstream.body?.cancel();
            const diagnostic = {
                stage: "upstream_response",
                upstreamStatus: upstream.status,
                contentType: receivedType ?? null,
                range,
                videoId: access.track.videoId,
                sourceSecondsUntilExpiry: Number.isFinite(source.expiresAt)
                    ? Math.floor((source.expiresAt - Date.now()) / 1000)
                    : null,
            };
            webLogger.warn({event: "music.radio_audio_upstream_failed", ...diagnostic}, "라디오 음원 응답 실패");
            return problem(upstream.status === 403
                ? "음원 서버에서 이 곡의 요청을 거부했어요."
                : "이 곡의 음원을 재생할 수 없어요.", 502, diagnostic,
                upstream.status === 403 ? "audio_source_rejected" : undefined);
        }
        const headers = new Headers(noStore);
        headers.set("Content-Type", type);
        for (const key of ["accept-ranges", "content-length", "content-range"]) {
            const value = upstream.headers.get(key);
            if (value) headers.set(key, value);
        }
        return new Response(upstream.body, {status: upstream.status, headers});
    } catch (error) {
        if (request.signal.aborted) return new Response(null, {status: 499});
        const failure = error as {cause?: {code?: unknown}; code?: unknown};
        const code = failure?.cause?.code ?? failure?.code;
        const diagnostic = {
            stage: "stream_connection",
            code: typeof code === "string" && /^[A-Z][A-Z0-9_]+$/.test(code) ? code : null,
        };
        webLogger.warn({event: "music.radio_audio_stream_failed", videoId: access.track.videoId, ...diagnostic}, "라디오 음원 연결 실패");
        return problem("이 곡의 음원을 가져오지 못했어요.", 502, diagnostic);
    }
}
