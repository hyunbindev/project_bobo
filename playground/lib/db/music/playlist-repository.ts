import {and, asc, eq, sql} from "drizzle-orm";
import type {TrackPreview} from "@/components/music/track-entry";
import {getPlaygroundDb} from "../client";
import {users} from "../identity/users";
import {playlistItems} from "./playlist-items";
import {playlists} from "./playlists";
import {tracks} from "./tracks";

const provider = "youtube";

export async function listDefaultTracks(discordUserId: string, limit: number): Promise<TrackPreview[]> {
    const rows = await getPlaygroundDb().select({
        videoId: tracks.videoId, title: tracks.title, artistName: tracks.artistName,
    }).from(users)
        .innerJoin(playlists, eq(playlists.ownerUserId, users.id))
        .innerJoin(playlistItems, eq(playlistItems.playlistId, playlists.id))
        .innerJoin(tracks, eq(tracks.id, playlistItems.trackId))
        .where(and(eq(users.discordUserId, discordUserId), eq(playlists.kind, "default"), eq(tracks.provider, provider)))
        .orderBy(asc(playlistItems.position)).limit(limit);
    return rows.map(({videoId, title, artistName}) => ({
        videoId, title, subtitle: artistName ?? undefined, thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    }));
}

export async function updateDefaultTrack(discordUserId: string, track: TrackPreview, action: "add" | "remove") {
    await getPlaygroundDb().transaction(async (tx) => {
        const [owner] = await tx.select({id: users.id}).from(users)
            .where(eq(users.discordUserId, discordUserId)).for("update");
        if (!owner) throw new Error("Playground account not found");

        let [playlist] = await tx.select({id: playlists.id}).from(playlists)
            .where(and(eq(playlists.ownerUserId, owner.id), eq(playlists.kind, "default")));
        const trackMatch = and(eq(tracks.provider, provider), eq(tracks.videoId, track.videoId));

        if (action === "remove") {
            if (!playlist) return;
            await tx.delete(playlistItems).where(and(
                eq(playlistItems.playlistId, playlist.id),
                eq(playlistItems.trackId, tx.select({id: tracks.id}).from(tracks).where(trackMatch)),
            ));
            return;
        }

        if (!playlist) {
            [playlist] = await tx.insert(playlists).values({ownerUserId: owner.id, name: "기본 재생목록", kind: "default"})
                .returning({id: playlists.id});
        }
        await tx.insert(tracks).values({
            provider, videoId: track.videoId, title: track.title || track.videoId, artistName: track.subtitle,
        }).onConflictDoNothing({target: [tracks.provider, tracks.videoId]});
        const [savedTrack] = await tx.select({id: tracks.id}).from(tracks).where(trackMatch);
        const [{position}] = await tx.select({
            position: sql<number>`coalesce(max(${playlistItems.position}), -1) + 1`,
        }).from(playlistItems).where(eq(playlistItems.playlistId, playlist.id));
        await tx.insert(playlistItems).values({playlistId: playlist.id, trackId: savedTrack.id, position})
            .onConflictDoNothing({target: [playlistItems.playlistId, playlistItems.trackId]});
    });
}
