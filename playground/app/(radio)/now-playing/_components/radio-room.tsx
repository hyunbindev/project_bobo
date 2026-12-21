"use client";

import {Pause, Play, Radio, SkipBack, SkipForward} from "lucide-react";
import Image from "next/image";
import {useState} from "react";
import {useActivitySession} from "@/components/activity-session";
import {useRadioRoom} from "@/components/music/use-radio-room";
import {radioPreview} from "@/components/music/radio-preview";
import {TrackThumbnail} from "@/components/music/track-card";
import {SlidingTitle} from "@/components/music/sliding-title";
import {ParticipantsPanel} from "./participants-panel";

export function RadioRoom() {
    const [previewPlaying, setPreviewPlaying] = useState(false);
    const activity = useActivitySession();
    const radio = useRadioRoom();
    const room = radio?.room;
    const preview = activity.participantStatus === "preview";
    const playing = preview ? previewPlaying : room?.playback?.startedAt != null;
    const current = room?.playback?.track;
    const title = current?.title ?? current?.videoId ?? (preview ? radioPreview.title : "재생 중인 곡 없음");
    const thumbnail = current && (current.thumbnail ?? `https://i.ytimg.com/vi/${current.videoId}/hqdefault.jpg`);
    const canPlay = preview || Boolean(current || room?.queue.length);
    const preparing = Boolean(room?.playback?.preparationId);
    const canSkip = Boolean(room?.queue.length && room.queue.at(-1)?.id !== current?.id);
    const playLabel = preparing ? "음원 준비 중" : playing ? "일시정지" : "재생";

    return (
        <section className="radio-room" aria-labelledby="radio-room-title">
            {thumbnail && <div className="radio-stage-glow" aria-hidden="true">
                <Image src={thumbnail} alt="" fill unoptimized/>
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
                            <p className="muted">{current?.subtitle ?? (preview ? radioPreview.subtitle : "BOBO Radio")}</p>
                        </div>
                        <div className="radio-playback">
                            <div className="player-controls" role="group" aria-label="재생 제어">
                                <button type="button" aria-label="이전 곡" title="이전 곡" disabled={!room?.canGoBack}
                                        onClick={() => void radio?.send({action: "previous"})}>
                                    <SkipBack size={22} aria-hidden="true"/>
                                </button>
                                <button type="button" className="player-play" aria-label={playLabel} title={playLabel}
                                        disabled={!canPlay || preparing} onClick={() => {
                                            if (preview) setPreviewPlaying((active) => !active);
                                            else void radio?.send({action: playing ? "pause" : "play"});
                                        }}>
                                    {playing ? <Pause size={24} aria-hidden="true"/> :
                                        <Play size={24} aria-hidden="true"/>}
                                </button>
                                <button type="button" aria-label="다음 곡" title="다음 곡" disabled={!canSkip}
                                        onClick={() => void radio?.send({action: "next"})}>
                                    <SkipForward size={22} aria-hidden="true"/>
                                </button>
                            </div>
                            {preview && <p className="muted">재생 상태 미리보기</p>}
                        </div>
                    </div>
                </div>
            </div>
            <ParticipantsPanel/>
        </section>
    );
}
