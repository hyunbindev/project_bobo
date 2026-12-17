export type Track = { videoId: string; title: string; requestedBy: string };

export class GuildQueue {
  private readonly queues = new Map<string, Track[]>();

  enqueue(guildId: string, track: Track) {
    const queue = this.queues.get(guildId) ?? [];
    queue.push(track);
    this.queues.set(guildId, queue);
  }

  next(guildId: string) {
    const queue = this.queues.get(guildId);
    const track = queue?.shift();
    if (!queue?.length) this.queues.delete(guildId);
    return track;
  }
}
