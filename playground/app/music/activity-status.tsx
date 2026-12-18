"use client";

import {useEffect, useState} from "react";

export default function ActivityStatus() {
    const [status, setStatus] = useState("미리보기");
    useEffect(() => {
        if (!new URLSearchParams(location.search).has("frame_id")) return;
        let active = true;
        let close: (() => void) | undefined;

        async function connect() {
            const id = process.env.NEXT_PUBLIC_MUSIC_CLIENT_ID;
            if (!id) return "앱 ID 미설정";
            const {DiscordSDK} = await import("@discord/embedded-app-sdk");
            if (!active) return "";
            const sdk = new DiscordSDK(id);
            close = () => sdk.close(1000, "Unmount");
            setStatus("Discord 연결 중");
            await sdk.ready();
            return "Discord 연결됨";
        }

        connect().then(
            (label) => {
                if (active) setStatus(label);
            },
            () => {
                if (active) setStatus("Discord 연결 실패");
            },
        );
        return () => {
            active = false;
            close?.();
        };
    }, []);
    return <span role="status">{status}</span>;
}
