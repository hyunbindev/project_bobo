import {Repeat, Shuffle} from "lucide-react";
import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card";
import type {RadioPlayback} from "@/lib/music/radio-room-types";
import {TrackList, type QueueTrack} from "./track-list";

export function QueuePanel({tracks, playback, onRemove, onSelect, status, repeat, shuffle, onRepeat, onShuffle}: {
    tracks: QueueTrack[];
    playback: RadioPlayback | null;
    onRemove?: (id: string) => void;
    onSelect?: (id: string) => void;
    status: string | null;
    repeat: boolean;
    shuffle: boolean;
    onRepeat?: (enabled: boolean) => void;
    onShuffle?: (enabled: boolean) => void;
}) {
    return (
        <Card as="aside" className="queue-panel" aria-labelledby="queue-title">
            <CardHeader className="queue-heading">
                <CardTitle id="queue-title">대기열</CardTitle>
                <span aria-live="polite">{tracks.length}곡</span>
            </CardHeader>
            <CardContent className="panel-scroll" role="region" aria-labelledby="queue-title" tabIndex={0}>
                {status && <p className="muted" role="status">{status}</p>}
                {(tracks.length > 0 || !status) && <TrackList tracks={tracks} onRemove={onRemove} onSelect={onSelect}
                    currentTrackId={playback?.track.id} paused={playback?.startedAt === null}
                    preparing={Boolean(playback?.preparationId)}/>}
            </CardContent>
            <div className="queue-playback-options" role="group" aria-label="대기열 재생 설정">
                <button type="button" aria-pressed={repeat} disabled={!onRepeat} onClick={() => onRepeat?.(!repeat)}>
                    <Repeat size={16} aria-hidden="true"/> 반복 재생
                </button>
                <button type="button" aria-pressed={shuffle} disabled={!onShuffle} onClick={() => onShuffle?.(!shuffle)}>
                    <Shuffle size={16} aria-hidden="true"/> 셔플
                </button>
            </div>
        </Card>
    );
}
