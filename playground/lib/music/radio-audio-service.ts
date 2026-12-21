import { randomUUID } from "node:crypto";
import { currentRadioTrack, getRadioAdmission } from "./radio-room-service";
import { YtDlpExtractor } from "./YtDlpExtractor";

type Admission = NonNullable<ReturnType<typeof getRadioAdmission>>;
type AudioSource = { url: URL; expiresAt: number };
type AudioGrant = { admission: Admission; trackId: string; source: AudioSource };

const store = globalThis as typeof globalThis & {
    playgroundAudioGrants?: Map<string, AudioGrant>;
};
const grants = store.playgroundAudioGrants ??= new Map<string, AudioGrant>();

export function issueRadioAudioTicket(admission: Admission, trackId: string, source: AudioSource) {
    if (!currentRadioTrack(admission, trackId)) return null;
    const now = Date.now();
    for (const [ticket, grant] of grants) {
        if (!grant.source || grant.source.expiresAt <= now || !currentRadioTrack(grant.admission, grant.trackId)) grants.delete(ticket);
    }
    const ticket = randomUUID();
    grants.set(ticket, {admission, trackId, source});
    return ticket;
}

export function getRadioAudioGrant(ticket: string) {
    const grant = grants.get(ticket);
    if (!grant?.source || grant.source.expiresAt <= Date.now()) return null;
    const track = currentRadioTrack(grant.admission, grant.trackId);
    return track ? {track, source: grant.source} : null;
}

export function validateRadioAudioUrl(url: URL) {
    if (url.protocol !== "https:" || url.port || url.username || url.password ||
        !/^(?:[a-z0-9-]+\.)*googlevideo\.com$/i.test(url.hostname)) {
        throw new Error("Unexpected audio CDN");
    }
    return url;
}

export async function resolveAudioSource(videoId: string, preferWebm: boolean): Promise<AudioSource> {
    const url = validateRadioAudioUrl(new URL(await new YtDlpExtractor().resolve(videoId, preferWebm)));
    const expirySeconds = Number(url.searchParams.get("expire"));
    const expiresAt = expirySeconds > 0 ? expirySeconds * 1000 : Infinity;
    if (expiresAt <= Date.now()) throw new Error("Expired audio CDN URL");
    return {url, expiresAt};
}

export async function fetchRadioAudio(url: URL, range: string | null, signal: AbortSignal) {
    let target = validateRadioAudioUrl(url);
    const redirectStatuses = [301, 302, 303, 307, 308];
    for (let redirects = 0; ; redirects++) {
        const response = await fetch(target, {
            headers: range ? {Range: range} : undefined,
            signal,
            redirect: "manual",
            cache: "no-store",
        });
        if (!redirectStatuses.includes(response.status)) return response;

        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!location || redirects >= 3) throw new Error("Invalid audio CDN redirect");
        target = validateRadioAudioUrl(new URL(location, target));
    }
}

