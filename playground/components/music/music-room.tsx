"use client";

import {useCallback, useEffect, useRef, useState, type ReactNode} from "react";
import ActivityStatus from "../activity-status";
import {useActivitySession} from "../activity-session";
import {MusicSideMenu} from "./music-side-menu";
import {PlayerBar} from "./player-bar";
import {QueuePanel} from "./queue-panel";
import type {TrackEntry, TrackPreview} from "./track-entry";
import {TrackInput} from "./track-input";
import {RightSidebar} from "../ui/right-sidebar";
import {SearchResults, type SearchResult} from "./search-results";
import {RadioRoomContext, useRadioConnection} from "@/hooks/music/use-radio-room";
import {RadioAudioPlayer, type AudioLoadingState, type RadioAudioControls} from "./radio-audio-player";

export function PlaygroundLayout({children}: { children: ReactNode }) {
    const activity = useActivitySession();
    const radio = useRadioConnection(activity.radio, activity.user?.discordUserId);
    const playback = radio.room?.playback ?? null;
    const {setRichPresence} = activity;
    const listening = playback?.startedAt != null;
    const preparing = Boolean(playback?.preparationId);
    const trackTitle = playback?.track.title?.trim() || playback?.track.videoId;
    const artist = playback?.track.subtitle?.trim();
    const artwork = playback?.track.thumbnail;
    const [volume, setVolume] = useState(.7);
    const [audioLoading, setAudioLoading] = useState<AudioLoadingState | null>(null);
    const audio = useRef<RadioAudioControls>(null);
    const [blockedTrackId, setBlockedTrackId] = useState<string | null>(null);
    const onAutoplayBlockedChange = useCallback((trackId: string, blocked: boolean) => {
        setBlockedTrackId((current) => blocked ? trackId : current === trackId ? null : current);
    }, []);
    const soundBlocked = Boolean(playback && blockedTrackId === playback.track.id);
    const loading = Boolean(activity.radio && playback &&
        (audioLoading?.trackId !== playback.track.id || audioLoading.loading));
    const preview = activity.participantStatus === "preview";
    const [tracks, setTracks] = useState<TrackEntry[]>([]);
    const queueTracks = radio.room?.queue.map((track) => {
        const requester = activity.participants.find(({id}) => id === track.requestedBy)
            ?? radio.room?.participants?.find(({id}) => id === track.requestedBy);
        return {...track, requestedByName: requester?.name ?? track.requestedByName, requestedByAvatarUrl: requester?.avatarUrl};
    }) ?? (preview ? tracks : []);
    const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
    const searchRequest = useRef<AbortController | null>(null);

    useEffect(() => {
        setRichPresence?.(trackTitle && !preparing ? {
            type: listening ? 2 : 0,
            details: trackTitle.slice(0, 128),
            state: listening ? (artist || "BOBO Radio").slice(0, 128) : "일시정지",
            assets: artwork ? {large_image: artwork} : undefined,
        } : null);
    }, [setRichPresence, listening, preparing, trackTitle, artist, artwork]);

    async function addTrack(track: TrackPreview) {
        if (activity.radio) return radio.send({action: "add", track});
        if (!preview) return false;
        const entry = {...track, id: crypto.randomUUID()};
        setTracks((previous) => [...previous, entry]);
        return true;
    }

    function togglePlayback() {
        if (listening && soundBlocked) {
            audio.current?.enableSound();
            return;
        }
        if (!radio.isHost || preparing) return;
        if (listening) {
            void radio.send({action: "pause"});
            return;
        }
        // Invoke HTMLMediaElement.play within the click, before waiting for the room command.
        const player = audio.current;
        player?.enableSound();
        void radio.send({action: "play"}).then((accepted) => {
            if (!accepted && audio.current === player) player?.sync();
        });
    }

    async function searchTracks(query: string, page = 1) {
        if (searchRequest.current) return;
        const request = new AbortController();
        searchRequest.current = request;
        const previousTracks = page > 1 && searchResult?.query === query ? searchResult.tracks : [];
        setSearchResult({query, page, tracks: previousTracks, status: "loading"});
        try {
            const params = new URLSearchParams({q: query, page: String(page)});
            const response = await fetch("/api/music/search?" + params, {signal: request.signal});
            const data = await response.json() as { tracks?: TrackPreview[]; hasNext?: boolean; error?: string };
            if (request.signal.aborted) return;
            if (!response.ok || !data.tracks) throw new Error(data.error ?? "검색에 실패했어요.");
            const uniqueTracks = new Map(previousTracks.map((track) => [track.videoId, track]));
            for (const track of data.tracks) {
                if (!uniqueTracks.has(track.videoId)) uniqueTracks.set(track.videoId, track);
            }
            setSearchResult({
                query,
                page,
                status: "ready",
                tracks: [...uniqueTracks.values()],
                hasNext: data.hasNext === true
            });
        } catch (error) {
            if (request.signal.aborted) return;
            setSearchResult({
                query,
                page,
                tracks: previousTracks,
                status: "error",
                message: error instanceof Error ? error.message : "검색에 실패했어요."
            });
        } finally {
            if (searchRequest.current === request) searchRequest.current = null;
        }
    }

    function closeSearch() {
        searchRequest.current?.abort();
        searchRequest.current = null;
        setSearchResult(null);
    }

    function removeTrack(id: string) {
        if (activity.radio) {
            void radio.send({action: "remove", id});
            return;
        }
        if (!preview) return;
        setTracks((previous) => previous.filter((track) => track.id !== id));
    }

    return (
        <div className="music-room">
            <header className="room-header">
                <strong>BOBO Playground</strong>
                <div className="room-search">
                    <TrackInput pending={searchResult?.status === "loading"} onSearch={searchTracks}
                                onAdd={async (track) => {
                                    const added = await addTrack(track);
                                    if (added) closeSearch();
                                    return added;
                                }}/>
                </div>
                <div className="room-status"><ActivityStatus/></div>
            </header>
            <div className="room-body">
                <MusicSideMenu onNavigate={closeSearch}/>
                <main className="room-main">
                    <div className="room-route" hidden={searchResult !== null}>
                        <RadioRoomContext.Provider value={{...radio, soundBlocked, togglePlayback}}>
                            {children}
                        </RadioRoomContext.Provider>
                    </div>
                    {searchResult && (
                        <SearchResults result={searchResult}
                                       onAdd={addTrack}
                                       onLoadMore={() => searchTracks(searchResult.query, searchResult.page + 1)}
                                       onRetry={() => searchTracks(searchResult.query, searchResult.page)}/>
                    )}
                </main>
                <RightSidebar>
                    <QueuePanel tracks={queueTracks} playback={playback}
                        repeat={radio.room?.repeat ?? false} shuffle={radio.room?.shuffle ?? false}
                        onRepeat={radio.isHost ? (enabled) => void radio.send({action: "set-repeat", enabled}) : undefined}
                        onShuffle={radio.isHost ? (enabled) => void radio.send({action: "set-shuffle", enabled}) : undefined}
                        onRemove={radio.isHost || preview ? removeTrack : undefined}
                        onSelect={radio.isHost ? (id) => void radio.send({action: "select", id}) : undefined}
                        status={activity.radioError ?? radio.error ?? (!preview && !radio.room ? "라디오 방에 연결 중이에요." : null)}/>
                </RightSidebar>
            </div>
            <PlayerBar playback={playback} loading={loading}
                clockOffsetMs={radio.clockOffsetMs} volume={volume} onVolumeChange={setVolume}>
                {playback && activity.radio && <RadioAudioPlayer key={playback.track.id} ref={audio} playback={playback} clockOffsetMs={radio.clockOffsetMs}
                    roomToken={activity.radio.roomToken} volume={volume}
                    onLoadingChange={setAudioLoading}
                    autoplayBlocked={soundBlocked} onAutoplayBlockedChange={onAutoplayBlockedChange}
                    onReady={(preparationId, duration) => radio.send({action: "ready", preparationId, duration})}
                    onEnded={(id, startedAt) => {
                        if (radio.isHost) void radio.send({action: "ended", id, startedAt});
                    }}/>}
            </PlayerBar>
        </div>
    );
}
