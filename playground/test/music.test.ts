import assert from "node:assert/strict";
import test from "node:test";
import { GuildQueue } from "../lib/music/GuildQueue.ts";
import { YtDlpExtractor } from "../lib/music/YtDlpExtractor.ts";

test("queues preserve order and isolate guilds", () => {
  const queue = new GuildQueue();
  const track = { videoId: "abcdefghijk", title: "first", requestedBy: "user" };
  queue.enqueue("a", track);
  queue.enqueue("a", { ...track, title: "second" });
  assert.equal(queue.next("b"), undefined);
  assert.equal(queue.next("a"), track);
  assert.equal(queue.next("a")?.title, "second");
  assert.equal(queue.next("a"), undefined);
});

test("rejects arbitrary URLs before invoking yt-dlp", async () => {
  await assert.rejects(new YtDlpExtractor().resolve("http://localhost"), /Invalid video ID/);
});
