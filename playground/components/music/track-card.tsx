"use client";

import {Music2} from "lucide-react";
import Image from "next/image";
import {useState} from "react";
import {activityThumbnailUrl} from "@/lib/music/thumbnail-url";

type TrackCardProps = {
    title: string;
    subtitle: string;
    thumbnail?: string;
    href: string;
};

export function TrackThumbnail({thumbnail, className}: { thumbnail?: string; className?: string }) {
    const [failedImage, setFailedImage] = useState<string>();
    const src = activityThumbnailUrl(thumbnail);

    return (
            <span className={`track-card-thumbnail ${className ?? ""}`}>
                {src && failedImage !== src ? (
                    <Image
                        src={src}
                        alt=""
                        fill
                        unoptimized
                        onError={() => setFailedImage(src)}
                    />
                ) : <Music2 aria-hidden="true" size={28}/>}
            </span>
    );
}

export function TrackCard({title, subtitle, thumbnail, href}: TrackCardProps) {
    return (
        <a className="track-card" href={href} target="_blank" rel="noreferrer">
            <TrackThumbnail thumbnail={thumbnail}/>
            <strong className="track-card-title">{title}</strong>
            <p className="track-card-subtitle muted">{subtitle}</p>
        </a>
    );
}
