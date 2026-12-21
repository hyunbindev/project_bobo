import {NextRequest, NextResponse} from "next/server";
import {authenticateActivity} from "@/lib/discord/activity-auth-service";
import {createWebSession, webCookieOptions, webOAuthCookie, webRadioConfig, webSessionCookie, webSessionSeconds} from "@/lib/discord/web-radio-service";

export async function GET(request: NextRequest) {
    const config = webRadioConfig();
    if (!config) return new Response("웹 라디오 설정을 확인해 주세요.", {status: 503});

    const query = request.nextUrl.searchParams;
    const [state, verifier] = request.cookies.get(webOAuthCookie)?.value.split(".") ?? [];
    const code = query.get("code");
    const issuer = query.get("iss");
    const valid = state && verifier && state === query.get("state") && code &&
        (!issuer || issuer === "https://discord.com");
    const result = valid ? await authenticateActivity(code, {redirectUri: config.callback.href, verifier}) : null;

    const destination = new URL(result?.ok ? "/" : "/?web_login=failed", config.callback);
    const response = NextResponse.redirect(destination, {headers: {"Cache-Control": "no-store"}});
    response.cookies.set(webOAuthCookie, "", {...webCookieOptions, maxAge: 0});
    if (result?.ok) {
        const token = createWebSession(result, request.cookies.get(webSessionCookie)?.value);
        response.cookies.set(webSessionCookie, token, {...webCookieOptions, maxAge: webSessionSeconds});
    }
    return response;
}
