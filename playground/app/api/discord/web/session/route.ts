import {NextRequest} from "next/server";
import {getWebSession, joinWebRadio, webRadioConfig, webSessionCookie} from "@/lib/discord/web-radio-service";

export async function POST(request: NextRequest) {
    const headers = {"Cache-Control": "no-store"};
    if (request.headers.get("sec-fetch-site") === "cross-site") {
        return Response.json({}, {status: 403, headers});
    }
    const config = webRadioConfig();
    if (!config) return Response.json({enabled: false}, {headers});
    if (request.headers.get("origin") !== config.callback.origin) {
        return Response.json({}, {status: 403, headers});
    }
    const session = getWebSession(request.cookies.get(webSessionCookie)?.value);
    if (!session) return Response.json({enabled: true}, {headers});

    return Response.json({enabled: true, ...await joinWebRadio(session, config)}, {headers});
}
