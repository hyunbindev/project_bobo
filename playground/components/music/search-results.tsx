import {useEffect, useRef, useState} from "react";
import {Card, CardContent} from "@/components/ui/card";
import {TrackRow} from "./track-row";
import type {TrackPreview} from "./track-entry";

export type SearchResult = { query: string; page: number; tracks: TrackPreview[] } & (
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; hasNext: boolean }
    );

function SearchTrackRow({track, onAdd}: { track: TrackPreview; onAdd: (track: TrackPreview) => Promise<boolean> }) {
    const [pending, setPending] = useState(false);
    async function add() {
        if (pending) return;
        setPending(true);
        try {
            await onAdd(track);
        } finally {
            setPending(false);
        }
    }

    return (
        <TrackRow track={track} onActivate={() => void add()} actionLabel="대기열에 추가" pending={pending}/>
    );
}

export function SearchResults({result, onAdd, onLoadMore, onRetry}: {
    result: SearchResult;
    onAdd: (track: TrackPreview) => Promise<boolean>;
    onLoadMore: () => void;
    onRetry: () => void;
}) {
    const scrollPanel = useRef<HTMLDivElement>(null);
    const sentinel = useRef<HTMLDivElement>(null);
    const hasNext = result.status === "ready" && result.hasNext;

    useEffect(() => {
        if (!hasNext || !sentinel.current || !scrollPanel.current) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry?.isIntersecting) {
                observer.disconnect();
                onLoadMore();
            }
        }, {root: scrollPanel.current, rootMargin: "0px 0px 80px 0px"});
        observer.observe(sentinel.current);
        return () => observer.disconnect();
    }, [hasNext, onLoadMore]);

    return (
        <Card as="section" className="track-search-results" aria-labelledby="search-results-title">
            <CardContent key={result.query} ref={scrollPanel} className="panel-scroll" role="region"
                         aria-labelledby="search-results-title" tabIndex={0}>
                {!!result.tracks.length && (
                    <ul className="search-track-list" aria-label="검색된 곡">
                        {result.tracks.map((track) => (
                            <SearchTrackRow key={track.videoId} track={track} onAdd={onAdd}/>
                        ))}
                    </ul>
                )}
                {result.status === "loading" && <p className="search-load-status muted"
                                                   role="status">{result.page === 1 ? "곡을 찾고 있어요." : "곡을 더 불러오고 있어요."}</p>}
                {result.status === "error" && (
                    <div className="search-load-status">
                        <p role="alert">{result.message}</p>
                        <button type="button" onClick={onRetry}>다시 시도</button>
                    </div>
                )}

                {result.status === "ready" && !result.tracks.length && !hasNext &&
                    <p className="muted" role="status">검색 결과가 없어요.</p>}
                {hasNext && <div ref={sentinel} className="search-scroll-sentinel" aria-hidden="true"/>}

            </CardContent>
        </Card>
    );
}
