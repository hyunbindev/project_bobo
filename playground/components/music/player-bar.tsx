import { Music2, Volume2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { playbackPosition, type RadioPlayback } from "@/lib/music/radio-room-types";
import { radioPreview } from "./radio-preview";
import { TrackThumbnail } from "./track-card";
import { SlidingTitle } from "./sliding-title";

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function PlayerBar({ showRadioPreview, playback, clockOffsetMs, volume, onVolumeChange, loading, children }: {
  showRadioPreview: boolean; playback: RadioPlayback | null; clockOffsetMs: number;
  volume: number; onVolumeChange: (volume: number) => void;
  loading: boolean;
  children: ReactNode;
}) {
  const [now, setNow] = useState(0);
  const startedAt = playback?.startedAt;
  useEffect(() => {
    if (startedAt == null) return;
    const timer = setInterval(() => setNow(Date.now() + clockOffsetMs), 250);
    return () => clearInterval(timer);
  }, [startedAt, clockOffsetMs]);
  const track = playback?.track ?? (showRadioPreview ? radioPreview : null);
  const title = track?.title ?? playback?.track.videoId ?? "재생 중인 곡 없음";
  const elapsed = Math.floor(playback ? playbackPosition(playback, now) : showRadioPreview ? radioPreview.elapsed : 0);
  const duration = track?.duration ?? 0;
  return (
    <footer className="player-bar" aria-label="재생 상태">
      <div className="player-track">
        <div className="player-artwork" aria-hidden="true">
          {playback ? <TrackThumbnail thumbnail={playback.track.thumbnail ?? `https://i.ytimg.com/vi/${playback.track.videoId}/hqdefault.jpg`}/>
            : <Music2 size={20}/>}
        </div>
        <div className="player-track-details">
          <strong>{startedAt != null ? <SlidingTitle title={title}/> : title}</strong>
          <p className="muted">{track?.subtitle ?? "음성 재생 준비 중"}</p>
        </div>
      </div>
      <div className="player-center">
        <div className="player-timeline">
          {children}
          {loading ? <span className="player-loading" role="status">음원을 준비하고 있어요.</span> : <>
            <span aria-hidden="true">{formatTime(elapsed)}</span>
            <progress aria-label="재생 진행률" value={duration ? elapsed : 0} max={duration || 100} />
            <span aria-hidden="true">{formatTime(Math.floor(duration))}</span>
          </>}
        </div>
      </div>
        <div className="player-volume">
          <Volume2 size={18} aria-hidden="true" />
          <input aria-label="내 볼륨" type="range" min={0} max={100} value={Math.round(volume * 100)}
            onChange={(event) => onVolumeChange(Number(event.currentTarget.value) / 100)} />
        </div>
    </footer>
  );
}
