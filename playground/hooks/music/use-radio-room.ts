"use client";

import {createContext, useContext, useEffect, useState} from "react";
import {sendRadioCommand, streamRadioRoom} from "@/lib/music/radio-room-client";
import type {RadioCommand, RadioRoomState} from "@/lib/music/radio-room-types";

type RadioConnection = {
    room: RadioRoomState | null;
    clockOffsetMs: number;
    isHost: boolean;
    error: string | null;
    send: (command: RadioCommand) => Promise<boolean>;
};

export const RadioRoomContext = createContext<(RadioConnection & {
    soundBlocked: boolean;
    togglePlayback: () => void;
}) | null>(null);

export function useRadioRoom() {
    return useContext(RadioRoomContext);
}

export function useRadioConnection(admission: { channelId: string; roomToken: string } | null, discordUserId?: string): RadioConnection {
    const [snapshot, setSnapshot] = useState<{
        token: string;
        state: RadioRoomState;
        clockOffsetMs: number
    } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const token = admission?.roomToken;

    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();

        async function connect(roomToken: string) {
            while (!controller.signal.aborted) {
                try {
                    const status = await streamRadioRoom(roomToken, controller.signal, ({serverTime, ...state}) => {
                        const clockOffsetMs = Number.isFinite(serverTime) ? serverTime - Date.now() : 0;
                        setSnapshot({token: roomToken, state, clockOffsetMs});
                        setError(null);
                    });
                    if (status === "expired") {
                        if (!controller.signal.aborted) setError("라디오 연결이 만료됐어요. 페이지를 다시 열어 주세요.");
                        return;
                    }
                } catch {
                    if (controller.signal.aborted) return;
                }
                if (controller.signal.aborted) return;
                setError("라디오 연결을 다시 시도하고 있어요.");
                await new Promise((resolve) => setTimeout(resolve, 2000));
            }
        }

        void connect(token);
        return () => controller.abort();
    }, [token]);

    async function send(command: RadioCommand) {
        if (!token) return false;
        try {
            await sendRadioCommand(token, command);
            setError(null);
            return true;
        } catch (error) {
            setError(error instanceof Error ? error.message : "라디오 요청을 처리하지 못했어요.");
            return false;
        }
    }

    const active = snapshot?.token === token ? snapshot : null;
    const room = active?.state ?? null;
    return {room, clockOffsetMs: active?.clockOffsetMs ?? 0, isHost: Boolean(discordUserId && room?.hostUserId === discordUserId), error, send};
}
