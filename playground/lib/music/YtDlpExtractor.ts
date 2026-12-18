import {execFile} from "node:child_process";
import {promisify} from "node:util";

const run = promisify(execFile);

export class YtDlpExtractor {
    async resolve(videoId: string) {
        if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) throw new Error("Invalid video ID");
        const {stdout} = await run("yt-dlp", [
            "--ignore-config", "--no-playlist", "-f", "bestaudio", "--get-url",
            "--", "https://www.youtube.com/watch?v=" + videoId,
        ], {timeout: 20000});
        const stream = new URL(stdout.trim());
        if (stream.protocol !== "https:") throw new Error("Invalid stream protocol");
        return stream.href;
    }
}
