export async function GET(request: Request) {
    const videoId = new URL(request.url).searchParams.get("videoId");
    if (!videoId || !/^[\w-]{11}$/.test(videoId)) {
        return new Response(null, {status: 400});
    }

    try {
        const upstream = await fetch(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, {
            redirect: "error",
            signal: AbortSignal.timeout(5000),
        });
        if (!upstream.ok || !upstream.body || !upstream.headers.get("content-type")?.startsWith("image/jpeg")) {
            await upstream.body?.cancel();
            return new Response(null, {status: upstream.status === 404 ? 404 : 502});
        }
        return new Response(upstream.body, {headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "public, max-age=3600, s-maxage=86400",
            "X-Content-Type-Options": "nosniff",
        }});
    } catch {
        return new Response(null, {status: 502});
    }
}
