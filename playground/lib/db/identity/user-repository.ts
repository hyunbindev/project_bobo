import {getPlaygroundDb} from "../client";
import {users} from "./users";

export async function upsertDiscordUser(discordUserId: string, nickname: string) {
    const db = getPlaygroundDb();
    const [user] = await db.insert(users).values({discordUserId, nickname})
        .onConflictDoUpdate({target: users.discordUserId, set: {nickname}})
        .returning();
    if (!user) throw new Error("Playground user could not be saved.");
    return user;
}
