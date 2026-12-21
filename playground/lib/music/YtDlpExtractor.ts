import {execFile} from "node:child_process";
import {promisify} from "node:util";

const run = promisify(execFile);

function ytDlp() {
    return process.env.YT_DLP_PATH?.trim() || "yt-dlp";
}

export class YtDlpExtractor {
    async search(query: string, page = 1) {
        const pageSize = 8;
        const start = (page - 1) * pageSize + 1;
        const end = start + pageSize;
        const {stdout} = await run(ytDlp(), [
            "--ignore-config", "--flat-playlist", "--dump-json", "--socket-timeout", "8",
            "--retries", "0", "--playlist-items", `${start}:${end}`, "--", `ytsearch${end}:${query}`,
        ], {timeout: 15000, maxBuffer: 512 * 1024});

        const entries = stdout.split(/\r?\n/).filter(Boolean);
        const tracks = entries.slice(0, pageSize).flatMap((line) => {
            const item = JSON.parse(line) as {
                id?: string;
                title?: string;
                artists?: string[];
                artist?: string;
                channel?: string;
                uploader?: string;
                duration?: number;
            };
            if (!item.id || !/^[\w-]{11}$/.test(item.id) || !item.title) return [];
            const artists = item.artists?.map((artist) => artist.trim()).filter(Boolean).join(", ");
            return [{
                videoId: item.id,
                title: item.title,
                subtitle: artists || item.artist?.trim() || item.channel?.trim() || item.uploader?.trim() || "YouTube",
                duration: item.duration ?? undefined,
                thumbnail: `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
            }];
        });
        return {tracks, hasNext: entries.length > pageSize};
    }

    async resolve(videoId: string, preferWebm = false) {
        if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) throw new Error("Invalid video ID");
        const mp4 = "bestaudio[protocol=https][ext=m4a]";
        const webm = "bestaudio[protocol=https][ext=webm][acodec=opus]";
        const {stdout} = await run(ytDlp(), [
            "--ignore-config", "--no-playlist", "--socket-timeout", "8", "--retries", "0",
            "-f", preferWebm ? `${webm}/${mp4}` : `${mp4}/bestaudio[protocol=https][ext=webm]`, "--get-url",
            "--", "https://www.youtube.com/watch?v=" + videoId,
        ], {timeout: 20000});
        const stream = new URL(stdout.trim());
        if (stream.protocol !== "https:") throw new Error("Invalid stream protocol");
        return stream.href;
    }
}
