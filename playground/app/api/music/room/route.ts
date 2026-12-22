import { getRadioAdmission, subscribeToRadioRoom, updateRadioRoom } from "@/lib/music/radio-room-service";
import type { RadioCommand, RadioRoomState } from "@/lib/music/radio-room-types";
import { webLogger } from "@/lib/logger";

export const runtime = "nodejs";

function errorResponse(error: string, status: number) {
    return Response.json({error}, {status, headers: {"Cache-Control": "no-store"}});
}

export function GET(request: Request) {
    const admission = getRadioAdmission(request);
    if (!admission) return errorResponse("Activity에 다시 연결해 주세요.", 401);
    const encoder = new TextEncoder();
    let cleanup = () => {};
    const stream = new ReadableStream<Uint8Array>({
        start(controller) {
            const send = (state: RadioRoomState) =>
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({...state, serverTime: Date.now()})}\n\n`));
            const unsubscribe = subscribeToRadioRoom(admission, send);
            let closed = false;
            function close() {
                if (closed) return;
                cleanup();
                controller.close();
            }
            const heartbeat = setInterval(() => {
                if (Date.now() >= admission.expiresAt) close();
                else controller.enqueue(encoder.encode(": heartbeat\n\n"));
            }, 15000);
            cleanup = () => {
                if (closed) return;
                closed = true;
                clearInterval(heartbeat);
                request.signal.removeEventListener("abort", close);
                unsubscribe();
            };
            request.signal.addEventListener("abort", close, {once: true});
            if (request.signal.aborted) close();
        },
        cancel() { cleanup(); },
    });
    return new Response(stream, {headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
    }});
}

function parseCommand(value: unknown): RadioCommand | null {
    if (!value || typeof value !== "object" || !("action" in value)) return null;
    switch (value.action) {
        case "add": {
            if (!("track" in value) || !value.track || typeof value.track !== "object") return null;
            const {videoId, title, subtitle, duration} = value.track as Record<string, unknown>;
            if (typeof videoId !== "string" || !/^[\w-]{11}$/.test(videoId)) return null;
            return {action: "add", track: {
                videoId,
                title: typeof title === "string" ? title.trim().slice(0, 200) : undefined,
                subtitle: typeof subtitle === "string" ? subtitle.trim().slice(0, 120) : undefined,
                duration: typeof duration === "number" && Number.isFinite(duration) && duration > 0 ? duration : undefined,
                thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            }};
        }
        case "remove": case "select":
            return "id" in value && typeof value.id === "string" && /^[\da-f-]{36}$/i.test(value.id)
                ? {action: value.action, id: value.id} : null;
        case "ready":
            return "preparationId" in value && typeof value.preparationId === "string" && /^[\da-f-]{36}$/i.test(value.preparationId)
                ? {action: "ready", preparationId: value.preparationId,
                    duration: "duration" in value && typeof value.duration === "number" && Number.isFinite(value.duration) &&
                    value.duration > 0 ? value.duration : undefined}
                : null;
        case "ended":
            return "id" in value && typeof value.id === "string" && /^[\da-f-]{36}$/i.test(value.id) &&
                "startedAt" in value && typeof value.startedAt === "number" && Number.isSafeInteger(value.startedAt)
                ? {action: "ended", id: value.id, startedAt: value.startedAt} : null;
        case "play": case "pause": case "next": case "previous":
            return {action: value.action};
        case "set-repeat": case "set-shuffle":
            return "enabled" in value && typeof value.enabled === "boolean"
                ? {action: value.action, enabled: value.enabled} : null;
        default:
            return null;
    }
}

export async function POST(request: Request) {
    if (request.headers.get("sec-fetch-site") === "cross-site") return errorResponse("허용되지 않은 방 요청이에요.", 403);
    const admission = getRadioAdmission(request);
    if (!admission) return errorResponse("Activity에 다시 연결해 주세요.", 401);
    const command = parseCommand(await request.json().catch(() => null));
    if (!command) return errorResponse("재생 요청을 확인해 주세요.", 400);
    let result;
    try {
        result = await updateRadioRoom(admission, command);
    } catch {
        webLogger.warn({event: "music.playlist_write_failed", action: command.action}, "재생목록 변경 실패");
        return errorResponse("재생목록을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.", 503);
    }
    if (result === "forbidden") return errorResponse("재생과 대기열 관리는 방장만 할 수 있어요.", 403);
    if (!result) {
        const message = command.action === "select" ? "이 곡은 대기열에 없어요."
            : command.action === "remove" ? "현재 재생 중인 곡은 삭제할 수 없어요."
            : "대기열에 최대 100곡까지 담을 수 있어요.";
        return errorResponse(message, 409);
    }
    return new Response(null, {status: 204});
}
