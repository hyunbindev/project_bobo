import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import type { TrackPreview } from "./track-entry";

function getVideoId(input: string) {
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:") return null;
    const id = url.hostname === "youtu.be" ? url.pathname.slice(1)
      : ["youtube.com", "www.youtube.com", "music.youtube.com"].includes(url.hostname)
        && url.pathname === "/watch" ? url.searchParams.get("v") : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function TrackInput({ onAdd, onSearch, pending }: {
  onAdd: (track: TrackPreview) => Promise<boolean>;
  onSearch: (query: string) => void;
  pending: boolean;
}) {
  const [adding, setAdding] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || adding) return;
    const form = event.currentTarget;
    const query = String(new FormData(form).get("track")).trim();
    const videoId = getVideoId(query);
    if (videoId) {
      setAdding(true);
      try {
        if (await onAdd({ videoId })) form.reset();
      } finally {
        setAdding(false);
      }
      return;
    }
    onSearch(query);
  }

  return (
    <div className="track-form">
      <form className="track-field" role="search" onSubmit={submit}>
        <Search size={20} aria-hidden="true" />
        <input name="track" aria-label="곡 검색 또는 YouTube 링크 추가" required maxLength={160} placeholder="곡, 아티스트 또는 YouTube 링크" readOnly={adding} />
        <button type="submit" disabled={pending || adding}>{adding ? "추가 중" : "검색"}</button>
      </form>
    </div>
  );
}
