import type {ReactNode} from "react";
import {SlidingTitle} from "./sliding-title";
import {TrackThumbnail} from "./track-card";
import type {TrackPreview} from "./track-entry";

function durationLabel(duration?: number) {
    if (duration == null || !Number.isFinite(duration) || duration < 0) return "";
    const seconds = Math.floor(duration);
    const minutes = Math.floor(seconds / 60);
    const remainder = String(seconds % 60).padStart(2, "0");
    return minutes < 60 ? `${minutes}:${remainder}` : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${remainder}`;
}

export function TrackRow({track, current, playing, action, onActivate, actionLabel = "재생", pending = false}: {
    track: TrackPreview;
    current?: boolean;
    playing?: boolean;
    action?: ReactNode;
    onActivate?: () => void;
    actionLabel?: string;
    pending?: boolean;
}) {
    const title = track.title ?? track.videoId;
    const content = (
        <>
            <TrackThumbnail thumbnail={track.thumbnail ?? `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`}/>
            <span className="track-row-label">
                <strong>{current && playing ? <SlidingTitle title={title}/> : title}</strong>
                <span className="muted">{track.subtitle ?? "YouTube"}</span>
            </span>
            <span className="track-row-duration muted">{durationLabel(track.duration)}</span>
        </>
    );
    return (
        <li className="track-row" aria-current={current || undefined}>
            {onActivate ? (
                <button className="track-row-main" type="button" onClick={onActivate} disabled={pending}
                        aria-busy={pending || undefined} aria-label={`${title} ${actionLabel}`}>
                    {content}
                </button>
            ) : (
                <a className="track-row-main" href={`https://www.youtube.com/watch?v=${track.videoId}`}
                   target="_blank" rel="noreferrer">
                    {content}
                </a>
            )}
            {action}
        </li>
    );
}
