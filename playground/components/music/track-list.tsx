import { AudioLines, LoaderCircle, Pause, X } from "lucide-react";
import { TrackRow } from "./track-row";
import type { TrackEntry } from "./track-entry";

export function TrackList({ tracks, onRemove, onSelect, currentTrackId, paused, preparing }: {
  tracks: TrackEntry[];
  onRemove: (id: string) => void;
  onSelect?: (id: string) => void;
  currentTrackId?: string;
  paused?: boolean;
  preparing?: boolean;
}) {
  if (!tracks.length) return null;
  const label = preparing ? "음원 준비 중" : paused ? "일시정지" : "현재 재생";
  return (
    <ol className="queue-track-list" role="list">
      {tracks.map((track) => (
        <TrackRow key={track.id} track={track}
          current={track.id === currentTrackId}
          playing={track.id === currentTrackId && paused === false}
          onActivate={onSelect && (() => onSelect(track.id))}
          action={track.id === currentTrackId ? (
            <span className="queue-track-indicator" role="img" aria-label={label} title={label}>
              {preparing ? <LoaderCircle size={15} aria-hidden="true"/>
                : paused ? <Pause size={15} aria-hidden="true"/> : <AudioLines size={16} aria-hidden="true"/>}
            </span>
          ) : (
            <button className="queue-remove-track" type="button" onClick={() => onRemove(track.id)}
                    aria-label={`${track.title ?? track.videoId} 삭제`}><X size={16} aria-hidden="true"/></button>
          )}
        />
      ))}
    </ol>
  );
}
