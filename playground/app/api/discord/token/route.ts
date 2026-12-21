import {authenticateActivity} from "@/lib/discord/activity-auth-service";

export const runtime = "nodejs";

const authErrorStatus = {
    invalid_code: 400,
    discord_unavailable: 502,
    playground_unavailable: 503,
};

function errorResponse(error: string, status: number) {
    return Response.json({error}, {status, headers: {"Cache-Control": "no-store"}});
}

export async function POST(request: Request) {
    if (request.headers.get("sec-fetch-site") === "cross-site") {
        return errorResponse("허용되지 않은 인증 요청이에요.", 403);
    }
    if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
        return errorResponse("JSON 인증 요청이 필요해요.", 415);
    }

    const body: unknown = await request.json().catch(() => null);
    const code = typeof body === "object" && body !== null && "code" in body ? body.code : undefined;
    if (typeof code !== "string" || !code.trim() || code.length > 1024) {
        return errorResponse("Discord 인증 코드가 필요해요.", 400);
    }

    const result = await authenticateActivity(code);
    if (!result.ok) return errorResponse(result.message, authErrorStatus[result.reason]);

    const {id, discordUserId, nickname, createdAt} = result.user;
    return Response.json({
        access_token: result.accessToken,
        user: {id, discordUserId, nickname, createdAt: createdAt.toISOString()},
    }, {headers: {"Cache-Control": "no-store"}});
}
