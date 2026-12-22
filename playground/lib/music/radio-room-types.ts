import type { TrackEntry, TrackPreview } from "@/components/music/track-entry";

export type RoomTrack = TrackEntry & { requestedBy: string; requestedByName?: string };
export type RadioParticipant = {id: string; name: string; avatarUrl?: string};
export type RadioPlayback = { track: RoomTrack; positionSeconds: number; startedAt: number | null; preparationId?: string };
export type RadioRoomState = {
    channelId: string;
    hostUserId: string | null;
    participants: RadioParticipant[];
    queue: RoomTrack[];
    playback: RadioPlayback | null;
    canGoBack: boolean;
    repeat: boolean;
    shuffle: boolean;
};

export type RadioCommand =
    | { action: "add"; track: TrackPreview }
    | { action: "remove"; id: string }
    | { action: "select"; id: string }
    | { action: "ready"; preparationId: string; duration?: number }
    | { action: "ended"; id: string; startedAt: number }
    | { action: "set-repeat" | "set-shuffle"; enabled: boolean }
    | { action: "play" | "pause" | "next" | "previous" };

export function playbackPosition(playback: RadioPlayback, now: number) {
    const elapsed = playback.startedAt === null ? 0 : Math.max(0, now - playback.startedAt) / 1000;
    return Math.min(playback.positionSeconds + elapsed, playback.track.duration ?? Infinity);
}
