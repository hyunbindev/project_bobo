"use client";

import {Music2} from "lucide-react";
import Image from "next/image";
import {useState} from "react";

type TrackCardProps = {
    title: string;
    subtitle: string;
    thumbnail?: string;
    href: string;
};

export function TrackThumbnail({thumbnail, className}: { thumbnail?: string; className?: string }) {
    const [failedImage, setFailedImage] = useState<string>();

    return (
            <span className={`track-card-thumbnail ${className ?? ""}`}>
                {thumbnail && failedImage !== thumbnail ? (
                    <Image
                        src={thumbnail}
                        alt=""
                        fill
                        unoptimized
                        onError={() => setFailedImage(thumbnail)}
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
