import {webLogger} from "@/lib/logger";

const PUBG_API_BASE_URL = "https://api.pubg.com";
const ERROR_BODY_LOG_LIMIT = 2048;
// PUBG API가 사용하는 JSON:API 미디어 타입이다.
const PUBG_ACCEPT = "application/vnd.api+json";

type PubgFetchOptions = {
    searchParams?: Record<string, string>;
    authorization?: boolean;
};

export class PubgApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly retryAfter: string | null = null,
    ) {
        super(message);
        this.name = "PubgApiError";
    }
}

export async function pubgFetch<T>(
    path: string,
    options: PubgFetchOptions = {},
): Promise<T> {
    const apiKey = process.env.PUBG_API_KEY;
    const requiresAuthorization = options.authorization ?? true;

    // API 키가 클라이언트 번들에 노출되지 않도록 서버 환경 변수만 읽는다.
    if (requiresAuthorization && !apiKey) {
        webLogger.error({event: "pubg.api_configuration_error"}, "PUBG API key is missing");
        throw new PubgApiError("PUBG_API_KEY is not configured.", 500);
    }

    const url = new URL(path, PUBG_API_BASE_URL);

    for (const [key, value] of Object.entries(options.searchParams ?? {})) {
        url.searchParams.set(key, value);
    }

    let response: Response;
    const headers = new Headers({Accept: PUBG_ACCEPT});

    // Match API처럼 인증이 필요 없는 엔드포인트에는 Authorization을 보내지 않는다.
    if (requiresAuthorization && apiKey) {
        headers.set("Authorization", `Bearer ${apiKey}`);
    }

    try {
        response = await fetch(url, {
            headers,
            // 동기화 시 오래된 PUBG 응답을 재사용하지 않는다.
            cache: "no-store",
            // 외부 API 장애가 Next.js 요청을 계속 붙잡지 않도록 제한한다.
            signal: AbortSignal.timeout(10_000),
        });
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        const message = apiKey ? errorMessage.replaceAll(apiKey, "[REDACTED]") : errorMessage;
        webLogger.warn({
            event: "pubg.api_network_error",
            path: url.pathname,
            errorName: error instanceof Error ? error.name : undefined,
            message,
        }, "PUBG API request failed before receiving a response");
        throw new PubgApiError(`PUBG API request failed: ${message}`, 502);
    }

    if (!response.ok) {
        const retryAfter = response.headers.get("retry-after");
        const body = await response.text().catch(() => null);
        const safeBody = body && apiKey ? body.replaceAll(apiKey, "[REDACTED]") : body;
        webLogger.warn({
            event: "pubg.api_http_error",
            path: url.pathname,
            status: response.status,
            responseHeaders: {
                contentType: response.headers.get("content-type"),
                retryAfter,
                rateLimit: response.headers.get("x-ratelimit-limit"),
                rateLimitRemaining: response.headers.get("x-ratelimit-remaining"),
                rateLimitReset: response.headers.get("x-ratelimit-reset"),
                requestId: response.headers.get("x-request-id"),
                cfRay: response.headers.get("cf-ray"),
            },
            responseBody: safeBody?.slice(0, ERROR_BODY_LOG_LIMIT) ?? null,
            responseBodyTruncated: safeBody !== null && safeBody.length > ERROR_BODY_LOG_LIMIT,
        }, "PUBG API returned an error response");

        // Route Handler가 429와 Retry-After를 클라이언트에 전달할 수 있게 보존한다.
        throw new PubgApiError(
            `PUBG API returned ${response.status}.`,
            response.status,
            retryAfter,
        );
    }

    return (await response.json()) as T;
}
