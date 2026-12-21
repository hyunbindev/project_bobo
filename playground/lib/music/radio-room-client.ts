import type {RadioCommand, RadioRoomState} from "./radio-room-types";

type RadioSnapshot = RadioRoomState & {serverTime: number};
const roomEndpoint = "/api/music/room";

export async function streamRadioRoom(token: string, signal: AbortSignal, onSnapshot: (snapshot: RadioSnapshot) => void) {
    const response = await fetch(roomEndpoint, {
        headers: {Authorization: `Bearer ${token}`},
        signal,
        cache: "no-store",
    });
    if (response.status === 401) return "expired";
    if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("text/event-stream")) {
        throw new Error("라디오 연결 실패");
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    try {
        while (!signal.aborted) {
            const {done, value} = await reader.read();
            if (done) break;
            buffer += value;
            let end = buffer.indexOf("\n\n");
            while (end >= 0 && !signal.aborted) {
                const event = buffer.slice(0, end);
                buffer = buffer.slice(end + 2);
                if (event.startsWith("data: ")) onSnapshot(JSON.parse(event.slice(6)) as RadioSnapshot);
                end = buffer.indexOf("\n\n");
            }
        }
    } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
    }
}

export async function sendRadioCommand(token: string, command: RadioCommand) {
    const response = await fetch(roomEndpoint, {
        method: "POST",
        headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
        body: JSON.stringify(command),
    });
    if (!response.ok) {
        const result = await response.json().catch(() => null) as {error?: string} | null;
        throw new Error(result?.error ?? "라디오 요청을 처리하지 못했어요.");
    }
}
