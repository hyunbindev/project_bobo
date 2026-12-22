"use client";

import {Pause, Play, Radio, SkipBack, SkipForward} from "lucide-react";
import Image from "next/image";
import {useRadioRoom} from "@/hooks/music/use-radio-room";
import {TrackThumbnail} from "@/components/music/track-card";
import {SlidingTitle} from "@/components/music/sliding-title";
import {activityThumbnailUrl} from "@/lib/music/thumbnail-url";
import {ParticipantsPanel} from "./participants-panel";

export function RadioRoom() {
    const radio = useRadioRoom();
    const room = radio?.room;
    const isHost = radio?.isHost === true;
    const playing = room?.playback?.startedAt != null;
    const current = room?.playback?.track;
    const title = current?.title ?? current?.videoId ?? "재생 중인 곡 없음";
    const thumbnail = current && (current.thumbnail ?? `https://i.ytimg.com/vi/${current.videoId}/hqdefault.jpg`);
    const backdrop = activityThumbnailUrl(thumbnail);
    const canPlay = Boolean(current || room?.queue.length);
    const preparing = Boolean(room?.playback?.preparationId);
    const canSkip = Boolean(room?.queue.length &&
        (room.queue.at(-1)?.id !== current?.id || (room.repeat && room.queue.length > 1)));
    const needsSound = playing && radio?.soundBlocked;
    const playLabel = preparing ? "음원 준비 중" : needsSound ? "소리 켜기" : playing ? "일시정지" : "재생";

    return (
        <section className="radio-room" aria-labelledby="radio-room-title">
            {backdrop && <div className="radio-stage-glow" aria-hidden="true">
                <Image src={backdrop} alt="" fill unoptimized/>
            </div>}
            <div className="radio-stage">
                <div className="radio-broadcast">
                    <div className="radio-artwork" data-listening={playing} aria-hidden="true">
                        {thumbnail
                            ? <TrackThumbnail thumbnail={thumbnail}/>
                            : <Radio size="36%"/>}
                    </div>
                    <div className="radio-track-controls">
                        <div className="radio-track">
                            <h2 id="radio-room-title">
                                {current && playing ? <SlidingTitle title={title}/> : title}
                            </h2>
                            <p className="muted">{current?.subtitle ?? "BOBO Radio"}</p>
                        </div>
                        <div className="radio-playback">
                            <div className="player-controls" role="group" aria-label="재생 제어">
                                <button type="button" aria-label="이전 곡" title="이전 곡" disabled={!isHost || !room?.canGoBack}
                                        onClick={() => void radio?.send({action: "previous"})}>
                                    <SkipBack size={22} aria-hidden="true"/>
                                </button>
                                <button type="button" className="player-play" aria-label={playLabel} title={playLabel}
                                        disabled={!canPlay || preparing || (!isHost && !needsSound)}
                                        onClick={radio?.togglePlayback}>
                                    {playing && !needsSound ? <Pause size={24} aria-hidden="true"/> :
                                        <Play size={24} aria-hidden="true"/>}
                                </button>
                                <button type="button" aria-label="다음 곡" title="다음 곡" disabled={!isHost || !canSkip}
                                        onClick={() => void radio?.send({action: "next"})}>
                                    <SkipForward size={22} aria-hidden="true"/>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <ParticipantsPanel/>
        </section>
    );
}
