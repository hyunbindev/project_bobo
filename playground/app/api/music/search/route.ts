import {YtDlpExtractor} from "@/lib/music/YtDlpExtractor";
import {webLogger} from "@/lib/logger";

export const runtime = "nodejs";

export async function GET(request: Request) {
    const params = new URL(request.url).searchParams;
    const query = params.get("q")?.trim();
    const page = Number(params.get("page") ?? "1");
    if (!query || query.length < 2 || query.length > 100) {
        return Response.json({error: "검색어는 2~100자로 입력해 주세요."}, {status: 400});
    }
    const maxPage = 10;
    if (!Number.isInteger(page) || page < 1 || page > maxPage) {
        return Response.json({error: "페이지는 1~10 사이여야 해요."}, {status: 400});
    }

    try {
        const result = await new YtDlpExtractor().search(query, page);
        return Response.json({...result, hasNext: result.hasNext && page < maxPage});
    } catch {
        webLogger.warn({event: "music.search_failed", page}, "YouTube 검색 실패");
        return Response.json({error: "YouTube 검색에 연결하지 못했어요. 링크로 곡을 추가하거나 다시 시도해 주세요."}, {status: 503});
    }
}
