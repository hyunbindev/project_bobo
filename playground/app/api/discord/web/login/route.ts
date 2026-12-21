import {createHash, randomBytes} from "node:crypto";
import {NextRequest, NextResponse} from "next/server";
import {getWebSession, webCookieOptions, webOAuthCookie, webRadioConfig, webSessionCookie} from "@/lib/discord/web-radio-service";

export function GET(request: NextRequest) {
    const config = webRadioConfig();
    if (!config) return new Response("웹 라디오 설정을 확인해 주세요.", {status: 503});
    const headers = {"Cache-Control": "no-store"};
    if (getWebSession(request.cookies.get(webSessionCookie)?.value)) {
        return NextResponse.redirect(new URL("/", config.callback), {headers});
    }

    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const authorization = new URL("https://discord.com/oauth2/authorize");
    authorization.search = new URLSearchParams({
        client_id: config.clientId,
        response_type: "code",
        scope: "identify",
        redirect_uri: config.callback.href,
        state,
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
        code_challenge_method: "S256",
    }).toString();

    const response = NextResponse.redirect(authorization, {headers});
    response.cookies.set(webOAuthCookie, `${state}.${verifier}`, {...webCookieOptions, maxAge: 600});
    return response;
}
