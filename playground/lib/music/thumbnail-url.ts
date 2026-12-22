export function activityThumbnailUrl(thumbnail: string | undefined) {
    const videoId = thumbnail?.match(/^https:\/\/i\.ytimg\.com\/vi\/([\w-]{11})\/hqdefault\.jpg$/)?.[1];
    return videoId ? `/api/music/thumbnail?videoId=${videoId}` : thumbnail;
}
