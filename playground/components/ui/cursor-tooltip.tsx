"use client";

import {useLayoutEffect, useRef, type ReactNode} from "react";
import {createPortal} from "react-dom";

export function CursorTooltip({children, x, y}: {children: ReactNode; x: number; y: number}) {
    const tooltipRef = useRef<HTMLSpanElement>(null);

    useLayoutEffect(() => {
        const tooltip = tooltipRef.current;
        if (!tooltip) return;
        const {width, height} = tooltip.getBoundingClientRect();
        const gap = 12;
        const margin = 8;
        const left = Math.max(margin, Math.min(x + gap, window.innerWidth - width - margin));
        const below = y + gap;
        const top = below + height <= window.innerHeight - margin ? below : Math.max(margin, y - height - gap);
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;
    }, [x, y, children]);

    return createPortal(
        <span ref={tooltipRef} className="cursor-tooltip" aria-hidden="true">{children}</span>,
        document.body,
    );
}
