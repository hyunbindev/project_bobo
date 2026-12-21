"use client";

import {useEffect, useRef, useState, type CSSProperties} from "react";

export function SlidingTitle({title}: {title: string}) {
    const viewport = useRef<HTMLSpanElement>(null);
    const text = useRef<HTMLSpanElement>(null);
    const [overflow, setOverflow] = useState(0);

    useEffect(() => {
        const container = viewport.current;
        const label = text.current;
        if (!container || !label) return;

        const measure = () => setOverflow(Math.max(0, label.getBoundingClientRect().width - container.clientWidth));
        const observer = new ResizeObserver(measure);
        observer.observe(container);
        observer.observe(label);
        measure();
        return () => observer.disconnect();
    }, [title]);

    const motion = {
        display: "block",
        minWidth: 0,
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        "--title-travel": `-${overflow}px`,
        "--title-duration": `${Math.max(3, overflow / 26 + 1.5)}s`,
    } as CSSProperties;

    return (
        <span ref={viewport} className="sliding-title" data-overflow={overflow > 1} style={motion} title={title}>
            <span key={title} ref={text}>{title}</span>
        </span>
    );
}
