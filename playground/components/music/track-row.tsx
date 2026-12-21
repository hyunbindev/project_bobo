"use client";

import {useId, useState, type ReactNode} from "react";
import {CursorTooltip} from "@/components/ui/cursor-tooltip";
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

export function TrackRow({track, current, playing, action, onActivate, actionLabel = "재생", pending = false, readOnly, hoverDetail}: {
    track: TrackPreview;
    current?: boolean;
    playing?: boolean;
    action?: ReactNode;
    onActivate?: () => void;
    actionLabel?: string;
    pending?: boolean;
    readOnly?: boolean;
    hoverDetail?: {label: string; content: ReactNode};
}) {
    const title = track.title ?? track.videoId;
    const detailId = useId();
    const [pointer, setPointer] = useState<{x: number; y: number} | null>(null);
    const [focus, setFocus] = useState<{x: number; y: number} | null>(null);
    const tooltip = pointer ?? focus;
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
        <li className="track-row" aria-current={current || undefined}
            onPointerMove={hoverDetail ? (event) => {
                if (event.pointerType !== "touch") setPointer({x: event.clientX, y: event.clientY});
            } : undefined}
            onPointerLeave={hoverDetail ? () => setPointer(null) : undefined}
            onFocus={hoverDetail ? (event) => {
                if (!event.target.matches(":focus-visible")) return;
                const rect = event.currentTarget.getBoundingClientRect();
                setFocus({x: rect.left, y: rect.bottom});
            } : undefined}
            onBlur={hoverDetail ? () => setFocus(null) : undefined}>
            {onActivate ? (
                <button className="track-row-main" type="button" onClick={onActivate} disabled={pending}
                        aria-busy={pending || undefined} aria-label={`${title} ${actionLabel}`}
                        aria-describedby={hoverDetail ? detailId : undefined}>
                    {content}
                </button>
            ) : readOnly ? (
                <div className="track-row-main" tabIndex={hoverDetail ? 0 : undefined}
                     aria-describedby={hoverDetail ? detailId : undefined}>
                    {content}
                </div>
            ) : (
                <a className="track-row-main" href={`https://www.youtube.com/watch?v=${track.videoId}`}
                   target="_blank" rel="noreferrer">
                    {content}
                </a>
            )}
            {action}
            {hoverDetail && <span id={detailId} hidden>{hoverDetail.label}</span>}
            {hoverDetail && tooltip && <CursorTooltip x={tooltip.x} y={tooltip.y}>{hoverDetail.content}</CursorTooltip>}
        </li>
    );
}
