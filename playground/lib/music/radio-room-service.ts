import { randomUUID } from "node:crypto";
import { playbackPosition, type RadioCommand, type RadioPlayback, type RadioRoomState, type RoomTrack } from "./radio-room-types";

type Room = {
    state: RadioRoomState;
    listeners: Set<(state: RadioRoomState) => void>;
    emptyTimer?: ReturnType<typeof setTimeout>;
    previous?: RoomTrack[];
};
type Admission = { channelId: string; discordUserId: string; expiresAt: number };
const lifetime = 4 * 60 * 60 * 1000;
const emptyRoomGraceMs = 30_000;
const store = globalThis as typeof globalThis & {
    playgroundRadioRooms?: Map<string, Room>;
    playgroundRadioAdmissions?: Map<string, Admission>;
};
const rooms = store.playgroundRadioRooms ??= new Map<string, Room>();
const admissions = store.playgroundRadioAdmissions ??= new Map<string, Admission>();

export function admitRadioListener(channelId: string, discordUserId: string) {
    const now = Date.now();
    for (const [key, admission] of admissions) {
        if (admission.expiresAt <= now) admissions.delete(key);
    }
    const token = randomUUID();
    admissions.set(token, {channelId, discordUserId, expiresAt: now + lifetime});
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
        room = {state: {channelId, queue: [], playback: null, canGoBack: false}, listeners: new Set()};
        rooms.set(channelId, room);
    }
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
    if (room.listeners.size || room.emptyTimer) return;
    const {channelId} = room.state;
    room.emptyTimer = setTimeout(() => {
        room.emptyTimer = undefined;
        if (!room.listeners.size && rooms.get(channelId) === room) rooms.delete(channelId);
    }, emptyRoomGraceMs);
    room.emptyTimer.unref?.();
}

export function subscribeToRadioRoom(channelId: string, listener: (state: RadioRoomState) => void) {
    const room = roomFor(channelId);
    clearTimeout(room.emptyTimer);
    room.emptyTimer = undefined;
    room.listeners.add(listener);
    listener(room.state);
    return () => {
        if (room.listeners.delete(listener)) scheduleEmptyRoomCleanup(room);
    };
}

export function updateRadioRoom(admission: Admission, command: RadioCommand) {
    const room = roomFor(admission.channelId);
    scheduleEmptyRoomCleanup(room);
    const {queue, playback} = room.state;
    const currentIndex = queue.findIndex((track) => track.id === playback?.track.id);
    const now = Date.now();
    const prepare = (track: RoomTrack | undefined): RadioPlayback | null =>
        track ? {track, positionSeconds: 0, startedAt: null, preparationId: randomUUID()} : null;
    let next = room.state;
    switch (command.action) {
        case "add": {
            if (queue.length >= 100) return false;
            const track = {...command.track, id: randomUUID(), requestedBy: admission.discordUserId};
            next = {...next, queue: [...queue, track], playback: playback ?? prepare(track)};
            break;
        }
        case "remove":
            if (playback?.track.id === command.id) return false;
            next = {...next, queue: queue.filter((track) => track.id !== command.id)};
            break;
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
        case "ready":
            if (!playback || playback.preparationId !== command.preparationId) return true;
            next = {...next, playback: {...playback, startedAt: now, preparationId: undefined}};
            break;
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
    room.state = {...next, canGoBack: next.playback ? nextIndex > 0 : next.queue.length > 0};
    for (const listener of room.listeners) listener(room.state);
    return true;
}
