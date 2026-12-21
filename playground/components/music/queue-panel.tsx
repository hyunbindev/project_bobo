import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card";
import type {RadioPlayback} from "@/lib/music/radio-room-types";
import type {TrackEntry} from "./track-entry";
import {TrackList} from "./track-list";

export function QueuePanel({tracks, playback, onRemove, onSelect, status}: {
    tracks: TrackEntry[];
    playback: RadioPlayback | null;
    onRemove: (id: string) => void;
    onSelect?: (id: string) => void;
    status: string | null;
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
        </Card>
    );
}
