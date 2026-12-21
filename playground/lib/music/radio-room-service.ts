import { randomUUID } from "node:crypto";
import type { TrackPreview } from "@/components/music/track-entry";
import { listDefaultTracks, updateDefaultTrack } from "@/lib/db/music/playlist-repository";
import { webLogger } from "@/lib/logger";
import { syncRadioAnnouncement, type RadioAnnouncement } from "@/lib/discord/radio-announcement";
import { playbackPosition, type RadioCommand, type RadioPlayback, type RadioRoomState, type RoomTrack } from "./radio-room-types";

type Room = {
    state: RadioRoomState;
    listeners: Set<(state: RadioRoomState) => void>;
    participants: Map<string, number>;
    initialized?: boolean;
    pending?: Promise<unknown>;
    emptyTimer?: ReturnType<typeof setTimeout>;
    previous?: RoomTrack[];
    announcement?: RadioAnnouncement;
};
type Admission = { channelId: string; discordUserId: string; displayName?: string; avatarUrl?: string; expiresAt: number };
const lifetime = 4 * 60 * 60 * 1000;
const emptyRoomGraceMs = 30_000;
const queueLimit = 100;
const store = globalThis as typeof globalThis & {
    playgroundRadioRooms?: Map<string, Room>;
    playgroundRadioAdmissions?: Map<string, Admission>;
};
const rooms = store.playgroundRadioRooms ??= new Map<string, Room>();
const admissions = store.playgroundRadioAdmissions ??= new Map<string, Admission>();

export function admitRadioListener(channelId: string, discordUserId: string, displayName?: string, avatarUrl?: string) {
    const now = Date.now();
    for (const [key, admission] of admissions) {
        if (admission.expiresAt <= now) admissions.delete(key);
    }
    const token = randomUUID();
    admissions.set(token, {channelId, discordUserId, displayName, avatarUrl, expiresAt: now + lifetime});
    return token;
}

export function getRadioAdmission(request: Request) {
    const token = request.headers.get("authorization")?.match(/^Bearer ([\da-f-]{36})$/i)?.[1];
    const admission = token ? admissions.get(token) : undefined;
    return admission && admission.expiresAt > Date.now() ? admission : undefined;
}

export function currentRadioTrack(admission: Admission, trackId: string) {
    if (admission.expiresAt <= Date.now()) return undefined;
    const track = rooms.get(admission.channelId)?.state.playback?.track;
    return track?.id === trackId ? track : undefined;
}

function roomFor(channelId: string) {
    let room = rooms.get(channelId);
    if (!room) {
        room = {state: {channelId, hostUserId: null, participants: [], queue: [], playback: null, canGoBack: false},
            listeners: new Set(), participants: new Map()};
        rooms.set(channelId, room);
    }
    room.participants ??= new Map();
    if (room.previous) {
        // Preserve the old in-memory history when Next replaces this module during development.
        const {playback, queue} = room.state;
        const tracks = [...room.previous, ...(playback ? [playback.track] : []), ...queue];
        room.state = {...room.state, queue: tracks};
        delete room.previous;
    }
    return room;
}

function scheduleEmptyRoomCleanup(room: Room) {
    if (room.listeners.size || room.emptyTimer || room.pending) return;
    const {channelId} = room.state;
    room.emptyTimer = setTimeout(() => {
        room.emptyTimer = undefined;
        if (!room.listeners.size && !room.pending && rooms.get(channelId) === room) {
            rooms.delete(channelId);
            if (room.announcement) syncRadioAnnouncement(room.announcement, room.state, true);
        }
    }, emptyRoomGraceMs);
    room.emptyTimer.unref?.();
}

function publishParticipants(room: Room) {
    room.state = {...room.state, hostUserId: room.participants.keys().next().value ?? null};
    for (const listener of room.listeners) listener(room.state);
    if (room.listeners.size) syncRadioAnnouncement(room.announcement ??= {}, room.state);
}

function runRoomTask<T>(room: Room, work: () => Promise<T>) {
    const previous = room.pending ?? Promise.resolve();
    const pending = previous.then(work, work).finally(() => {
        if (room.pending !== pending) return;
        room.pending = undefined;
        scheduleEmptyRoomCleanup(room);
    });
    room.pending = pending;
    return pending;
}

function roomTrack(track: TrackPreview, {discordUserId, displayName}: Admission): RoomTrack {
    return {...track, id: randomUUID(), requestedBy: discordUserId, requestedByName: displayName};
}

function prepare(track: RoomTrack | undefined): RadioPlayback | null {
    return track ? {track, positionSeconds: 0, startedAt: null, preparationId: randomUUID()} : null;
}

export function subscribeToRadioRoom(admission: Admission, listener: (state: RadioRoomState) => void) {
    const room = roomFor(admission.channelId);
    const {discordUserId} = admission;
    clearTimeout(room.emptyTimer);
    room.emptyTimer = undefined;
    room.listeners.add(listener);
    room.participants.set(discordUserId, (room.participants.get(discordUserId) ?? 0) + 1);
    const participants = room.state.participants ?? [];
    if (!participants.some(({id}) => id === discordUserId)) {
        room.state = {...room.state, participants: [...participants, {
            id: discordUserId, name: admission.displayName || "Discord 사용자", avatarUrl: admission.avatarUrl,
        }]};
    }
    if (!room.initialized) {
        room.initialized = true;
        if (!room.state.queue.length) void runRoomTask(room, async () => {
            try {
                const tracks = await listDefaultTracks(discordUserId, queueLimit);
                if (room.state.hostUserId !== discordUserId || !tracks.length) return;
                const queue = tracks.map((track) => roomTrack(track, admission));
                room.state = {...room.state, queue, playback: prepare(queue[0])};
                for (const subscriber of room.listeners) subscriber(room.state);
                if (room.listeners.size) syncRadioAnnouncement(room.announcement ??= {}, room.state);
            } catch {
                webLogger.warn({event: "music.default_playlist_load_failed"}, "기본 재생목록을 불러오지 못했어요.");
            }
        });
    }
    publishParticipants(room);
    return () => {
        if (!room.listeners.delete(listener)) return;
        const connections = room.participants.get(discordUserId) ?? 0;
        if (connections > 1) room.participants.set(discordUserId, connections - 1);
        else {
            room.participants.delete(discordUserId);
            room.state = {...room.state, participants: room.state.participants.filter(({id}) => id !== discordUserId)};
            publishParticipants(room);
        }
        scheduleEmptyRoomCleanup(room);
    };
}

export function updateRadioRoom(admission: Admission, command: RadioCommand) {
    const room = roomFor(admission.channelId);
    return runRoomTask(room, () => applyRadioCommand(room, admission, command));
}

async function applyRadioCommand(room: Room, admission: Admission, command: RadioCommand) {
    if (!room.participants.has(admission.discordUserId) ||
        (command.action !== "add" && command.action !== "ready" && room.state.hostUserId !== admission.discordUserId)) {
        return "forbidden";
    }
    const {queue, playback} = room.state;
    const currentIndex = queue.findIndex((track) => track.id === playback?.track.id);
    const now = Date.now();
    let next = room.state;
    switch (command.action) {
        case "add": {
            if (queue.length >= queueLimit) return false;
            await updateDefaultTrack(admission.discordUserId, command.track, "add");
            const track = roomTrack(command.track, admission);
            next = {...next, queue: [...queue, track], playback: playback ?? prepare(track)};
            break;
        }
        case "remove": {
            if (playback?.track.id === command.id) return false;
            const removed = queue.find((track) => track.id === command.id);
            if (!removed) return true;
            const remaining = queue.filter((track) => track.id !== command.id);
            if (removed.requestedBy === admission.discordUserId && !remaining.some((track) =>
                track.requestedBy === removed.requestedBy && track.videoId === removed.videoId)) {
                await updateDefaultTrack(admission.discordUserId, removed, "remove");
            }
            next = {...next, queue: remaining};
            break;
        }
        case "select": {
            const track = queue.find((entry) => entry.id === command.id);
            if (!track) return false;
            if (playback?.track.id === track.id) {
                if (playback.startedAt === null && !playback.preparationId) next = {...next, playback: {...playback, startedAt: now}};
            } else {
                next = {...next, playback: prepare(track)};
            }
            break;
        }
        case "play":
            if (playback?.startedAt === null && !playback.preparationId) next = {...next, playback: {...playback, startedAt: now}};
            else if (!playback && queue.length) next = {...next, playback: prepare(queue[0])};
            break;
        case "ready": {
            if (!playback || playback.preparationId !== command.preparationId) return true;
            const track = playback.track.duration === undefined && command.duration !== undefined
                ? {...playback.track, duration: command.duration} : playback.track;
            next = {...next, queue: track === playback.track ? queue : queue.map((item) => item.id === track.id ? track : item),
                playback: {...playback, track, startedAt: now, preparationId: undefined}};
            break;
        }
        case "pause":
            if (playback && playback.startedAt !== null) {
                next = {...next, playback: {...playback, positionSeconds: playbackPosition(playback, now), startedAt: null}};
            }
            break;
        case "ended":
            if (playback?.track.id !== command.id || playback.startedAt !== command.startedAt) return true;
            // Multiple listeners can report the same ending. Only the active playback can advance.
        // falls through
        case "next":
            next = {...next, playback: prepare(queue[currentIndex + 1])};
            break;
        case "previous": {
            const track = playback ? queue[currentIndex - 1] : queue.at(-1);
            if (track) next = {...next, playback: prepare(track)};
            break;
        }
    }
    const nextIndex = next.queue.findIndex((track) => track.id === next.playback?.track.id);
    room.state = {...next, hostUserId: room.state.hostUserId, participants: room.state.participants,
        canGoBack: next.playback ? nextIndex > 0 : next.queue.length > 0};
    for (const listener of room.listeners) listener(room.state);
    if (room.listeners.size) syncRadioAnnouncement(room.announcement ??= {}, room.state);
    return true;
}
