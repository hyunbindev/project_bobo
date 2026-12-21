import { createContext, useContext, useEffect, useState } from "react";
import type { RadioCommand, RadioRoomState } from "@/lib/music/radio-room-types";

type RadioConnection = {
    room: RadioRoomState | null;
    clockOffsetMs: number;
    error: string | null;
    send: (command: RadioCommand) => Promise<boolean>;
};

export const RadioRoomContext = createContext<RadioConnection | null>(null);

export function useRadioRoom() {
    return useContext(RadioRoomContext);
}

export function useRadioConnection(admission: { channelId: string; roomToken: string } | null): RadioConnection {
    const [snapshot, setSnapshot] = useState<{token: string; state: RadioRoomState; clockOffsetMs: number} | null>(null);
    const [error, setError] = useState<string | null>(null);
    const token = admission?.roomToken;

    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();

        async function connect() {
            while (!controller.signal.aborted) {
                try {
                    const response = await fetch("/api/music/room", {
                        headers: {Authorization: `Bearer ${token}`},
                        signal: controller.signal,
                        cache: "no-store",
                    });
                    if (response.status === 401) {
                        setError("라디오 연결이 만료됐어요. Activity를 다시 열어 주세요.");
                        return;
                    }
                    if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("text/event-stream")) {
                        throw new Error("라디오 연결 실패");
                    }
                    let buffer = "";
                    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
                    try {
                        while (!controller.signal.aborted) {
                            const {done, value} = await reader.read();
                            if (done) break;
                            buffer += value;
                            let end = buffer.indexOf("\n\n");
                            while (end >= 0) {
                                const event = buffer.slice(0, end);
                                buffer = buffer.slice(end + 2);
                                if (event.startsWith("data: ")) {
                                    const {serverTime, ...state} = JSON.parse(event.slice(6)) as RadioRoomState & { serverTime: number };
                                    if (!controller.signal.aborted && token) {
                                        const clockOffsetMs = Number.isFinite(serverTime) ? serverTime - Date.now() : 0;
                                        setSnapshot({token, state, clockOffsetMs});
                                        setError(null);
                                    }
                                }
                                end = buffer.indexOf("\n\n");
                            }
                        }
                    } finally {
                        await reader.cancel().catch(() => {});
                        reader.releaseLock();
                    }
                } catch {
                    if (controller.signal.aborted) return;
                }
                if (controller.signal.aborted) return;
                setError("라디오 연결을 다시 시도하고 있어요.");
                await new Promise((resolve) => setTimeout(resolve, 2000));
            }
        }

        void connect();
        return () => controller.abort();
    }, [token]);

    async function send(command: RadioCommand) {
        if (!token) return false;
        try {
            const response = await fetch("/api/music/room", {
                method: "POST",
                headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
                body: JSON.stringify(command),
            });
            if (!response.ok) {
                const result = await response.json().catch(() => null) as {error?: string} | null;
                throw new Error(result?.error ?? "라디오 요청을 처리하지 못했어요.");
            }
            setError(null);
            return true;
        } catch (error) {
            setError(error instanceof Error ? error.message : "라디오 요청을 처리하지 못했어요.");
            return false;
        }
    }

    const active = snapshot?.token === token ? snapshot : null;
    return {room: active?.state ?? null, clockOffsetMs: active?.clockOffsetMs ?? 0, error, send};
}
