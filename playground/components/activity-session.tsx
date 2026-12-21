"use client";

import {createContext, useContext, useEffect, useState, type ReactNode} from "react";
import type {DiscordSDK} from "@discord/embedded-app-sdk";

type Participant = {
    id: string;
    name: string;
    avatarUrl?: string;
};

type PlaygroundUser = {
    id: string;
    discordUserId: string;
    nickname: string | null;
    createdAt: string;
};

type RichPresence = Parameters<DiscordSDK["commands"]["setActivity"]>[0]["activity"];
const presenceScope = "rpc.activities.write";

type ActivitySession = {
    status: string;
    instanceId: string | null;
    channelId: string | null;
    user: PlaygroundUser | null;
    profile: Participant | null;
    radio: { channelId: string; roomToken: string } | null;
    radioError: string | null;
    participants: Participant[];
    participantStatus: "preview" | "loading" | "ready" | "error";
    setRichPresence: ((activity: RichPresence) => void) | null;
    webAction?: "login" | "retry";
};

const initialSession: ActivitySession = {
    status: "미리보기", instanceId: null, channelId: null, user: null, profile: null, radio: null, radioError: null,
    participants: [], participantStatus: "preview",
    setRichPresence: null,
};
const ActivitySessionContext = createContext(initialSession);

export function useActivitySession() {
    return useContext(ActivitySessionContext);
}

type ConnectedParticipants = Awaited<ReturnType<DiscordSDK["commands"]["getActivityInstanceConnectedParticipants"]>>;

function participantAvatar(user: Pick<ConnectedParticipants["participants"][number], "id" | "avatar" | "discriminator">) {
    if (!/^\d+$/.test(user.id)) return undefined;
    if (user.avatar && /^(?:a_)?[a-f0-9]{32}$/i.test(user.avatar)) {
        return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`;
    }

    const index = /^\d{4}$/.test(user.discriminator) && user.discriminator !== "0000"
        ? Number(user.discriminator) % 5
        : Number((BigInt(user.id) >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

function reportActivityError(operation: string, error: unknown) {
    const details = typeof error === "object" && error !== null
        ? error as { code?: unknown; message?: unknown }
        : {};
    console.warn(`[Discord Activity] ${operation} 실패`, {
        code: typeof details.code === "number" || typeof details.code === "string" ? details.code : undefined,
        message: typeof details.message === "string" ? details.message : undefined,
    });
}

export function ActivitySessionProvider({children}: { children: ReactNode }) {
    const [session, setSession] = useState(initialSession);
    const [webAttempt, setWebAttempt] = useState(0);

    useEffect(() => {
        if (!new URLSearchParams(window.location.search).has("frame_id")) {
            const controller = new AbortController();
            async function connectWeb() {
                try {
                    // Let React discard a development-only effect before claiming a one-use ticket.
                    await Promise.resolve();
                    if (controller.signal.aborted) return;
                    const location = new URL(window.location.href);
                    const ticket = new URLSearchParams(location.hash.slice(1)).get("radio_ticket");
                    let ticketFailed = false;
                    if (ticket) {
                        location.hash = "";
                        window.history.replaceState(window.history.state, "", location);
                        const redemption = await fetch("/api/discord/web/redeem", {
                            method: "POST", headers: {"Content-Type": "application/json"},
                            body: JSON.stringify({ticket}), signal: controller.signal,
                        });
                        ticketFailed = !redemption.ok;
                    }
                    const response = await fetch("/api/discord/web/session", {method: "POST", signal: controller.signal});
                    if (!response.ok) throw new Error("웹 라디오에 연결하지 못했어요.");
                    const result = await response.json() as {
                        enabled: boolean; user?: PlaygroundUser; profile?: Participant;
                        radio?: ActivitySession["radio"]; error?: string;
                    };
                    if (controller.signal.aborted) return;
                    if (!result.enabled) {
                        setSession(initialSession);
                    } else if (!result.user || !result.profile) {
                        const failed = new URLSearchParams(window.location.search).get("web_login") === "failed";
                        setSession({...initialSession, status: "웹 라디오", participantStatus: "ready", webAction: "login",
                            radioError: ticketFailed ? "입장 링크를 사용할 수 없어요. Discord에서 /music을 다시 실행해 주세요."
                                : failed ? "Discord 로그인에 실패했어요. 다시 로그인해 주세요." : "Discord로 로그인해 주세요."});
                    } else {
                        setSession({...initialSession, status: "웹 라디오", participantStatus: "ready",
                            user: result.user, profile: result.profile, radio: result.radio ?? null,
                            channelId: result.radio?.channelId ?? null, radioError: result.error ?? null,
                            webAction: result.radio ? undefined : "retry"});
                    }
                } catch {
                    if (!controller.signal.aborted) {
                        setSession({...initialSession, status: "웹 라디오", participantStatus: "error",
                            radioError: "웹 라디오에 연결하지 못했어요.", webAction: "retry"});
                    }
                }
            }
            void connectWeb();
            return () => controller.abort();
        }
        let active = true;
        let sdk: DiscordSDK | undefined;
        let receivedUpdate = false;
        const tokenRequest = new AbortController();

        const updateParticipants = ({participants}: ConnectedParticipants) => {
            if (!active) return;
            receivedUpdate = true;
            setSession((current) => ({
                ...current,
                participantStatus: "ready",
                participants: participants.map((user) => ({
                    id: user.id,
                    name: user.nickname || user.global_name || user.username,
                    avatarUrl: participantAvatar(user),
                })),
            }));
        };

        async function connect() {
            const id = process.env.NEXT_PUBLIC_MUSIC_CLIENT_ID?.trim();
            if (!id) {
                setSession({...initialSession, status: "앱 ID 미설정", participantStatus: "error"});
                return;
            }
            const {DiscordSDK} = await import("@discord/embedded-app-sdk");
            if (!active) return;
            const client = new DiscordSDK(id, {
                disableConsoleLogOverride: process.env.NODE_ENV === "development",
            });
            sdk = client;
            setSession({...initialSession, status: "Discord 연결 중", participantStatus: "loading"});
            await client.ready();
            if (!active) return;

            setSession((current) => ({...current, status: "Discord 인증 중"}));
            const authorize = (withPresence: boolean) => client.commands.authorize({
                client_id: id,
                response_type: "code",
                prompt: "none",
                scope: withPresence ? ["identify", presenceScope] : ["identify"],
            });
            let authorization;
            try {
                authorization = await authorize(true);
            } catch (error) {
                if (!active) return;
                reportActivityError("Rich Presence 권한 요청", error);
                authorization = await authorize(false);
            }
            if (!active) return;

            const response = await fetch("/api/discord/token", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({code: authorization.code}),
                signal: tokenRequest.signal,
                cache: "no-store",
            });
            const contentType = response.headers.get("content-type") ?? "";
            if (!contentType.includes("application/json")) {
                const path = new URL(response.url || "/api/discord/token", window.location.origin).pathname;
                throw new Error(`Discord 토큰 API 응답 오류: HTTP ${response.status}, ${path}, ${contentType || "Content-Type 없음"}`);
            }
            const token = await response.json() as { access_token?: string; user?: PlaygroundUser; error?: string };
            if (!response.ok || !token.access_token || !token.user) {
                throw new Error(token.error ?? "Discord 토큰 교환에 실패했어요.");
            }
            if (!active) return;
            const authenticated = await client.commands.authenticate({access_token: token.access_token});
            if (!active) return;
            if (authenticated.user.id !== token.user.discordUserId) {
                throw new Error("Discord와 Playground의 사용자 ID가 일치하지 않아요.");
            }

            let presenceRequested = false;
            const setRichPresence: ActivitySession["setRichPresence"] = authenticated.scopes.includes(presenceScope)
                ? (activity) => {
                    if (!active || (!activity && !presenceRequested)) return;
                    presenceRequested = activity !== null;
                    // Clearing with null returns data: null, which this SDK version rejects.
                    void client.commands.setActivity({activity: activity ?? {type: 0}}).catch((error: unknown) => {
                        if (active) reportActivityError("Rich Presence 갱신", error);
                    });
                }
                : null;

            setSession((current) => ({
                ...current, status: "Discord 연결됨", instanceId: client.instanceId, channelId: client.channelId,
                user: token.user ?? null,
                profile: {
                    id: authenticated.user.id,
                    name: token.user?.nickname || authenticated.user.username,
                    avatarUrl: participantAvatar(authenticated.user),
                },
                setRichPresence,
            }));
            void joinRadio(client.instanceId, token.access_token);
            void client.subscribe("ACTIVITY_INSTANCE_PARTICIPANTS_UPDATE", updateParticipants).catch((error: unknown) => {
                if (active) reportActivityError("참여자 이벤트 구독", error);
            });
            try {
                const snapshot = await client.commands.getActivityInstanceConnectedParticipants();
                if (!receivedUpdate) updateParticipants(snapshot);
            } catch (error) {
                if (!active) return;
                reportActivityError("초기 참여자 조회", error);
                if (!receivedUpdate) setSession((current) => ({...current, participantStatus: "error"}));
            }
        }

        async function joinRadio(instanceId: string, accessToken: string) {
            try {
                const response = await fetch("/api/music/room/join", {
                    method: "POST",
                    headers: {Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json"},
                    body: JSON.stringify({instanceId}),
                    signal: tokenRequest.signal,
                    cache: "no-store",
                });
                const result = await response.json() as {channelId?: string; roomToken?: string; error?: string};
                if (!response.ok || !result.channelId || !result.roomToken) {
                    throw new Error(result.error ?? "라디오 방에 연결하지 못했어요.");
                }
                const radio = {channelId: result.channelId, roomToken: result.roomToken};
                if (active) setSession((current) => ({...current, radio, radioError: null}));
            } catch (error) {
                if (!active) return;
                reportActivityError("라디오 방 참가", error);
                setSession((current) => ({...current, radioError: error instanceof Error ? error.message : "라디오 방에 연결하지 못했어요."}));
            }
        }

        void connect().catch((error: unknown) => {
            if (!active) return;
            reportActivityError("SDK 연결 또는 OAuth 인증", error);
            setSession({...initialSession, status: "Discord 인증 실패", participantStatus: "error"});
        });
        return () => {
            active = false;
            tokenRequest.abort();
            sdk?.close(1000, "Unmount");
        };
    }, [webAttempt]);

    return (
        <ActivitySessionContext.Provider value={session}>
            <WebRadioRetryContext.Provider value={() => setWebAttempt((count) => count + 1)}>
                {children}
            </WebRadioRetryContext.Provider>
        </ActivitySessionContext.Provider>
    );
}

export const WebRadioRetryContext = createContext<() => void>(() => {});
