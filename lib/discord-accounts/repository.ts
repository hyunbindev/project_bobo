import {and, eq, inArray, isNotNull, isNull, or} from "drizzle-orm";

import {ConflictError} from "@/lib/api/errors";
import {db} from "@/lib/db";
import {clanMembers, clans, playerDiscordAccounts, players} from "@/lib/db/schema";
import type {
    DiscordRegistrationIdentity,
    DiscordNicknameTarget,
    DiscordRegistrationParams,
    LinkDiscordAccountInput
} from "@/lib/discord-accounts/types";
import type {PubgPlatform} from "@/lib/pubg/types";

type DatabaseClient = Omit<typeof db, "$client">;

export async function collectVoiceDiscordAccount(
    input: DiscordRegistrationIdentity & {
        profile?: { name: string; birthYear: number; nickname: string; platform: PubgPlatform };
    },
) {
    const configuredClanId = process.env.PUBG_CLAN_ID?.trim();
    return db.transaction(async (tx) => {
        const {profile} = input;
        const matches = profile ? await tx.select({id: players.id})
            .from(players)
            .innerJoin(clanMembers, eq(clanMembers.playerId, players.id))
            .innerJoin(clans, eq(clans.id, clanMembers.clanId))
            .where(and(
                eq(players.name, profile.nickname),
                eq(players.platform, profile.platform),
                eq(clans.platform, profile.platform),
                eq(clanMembers.status, "active"),
                configuredClanId ? eq(clans.pubgClanId, configuredClanId) : eq(clans.tag, "BOBO"),
            ))
            .limit(2) : [];
        const values = {
            discordGuildId: input.discordGuildId,
            discordUserId: input.discordUserId,
            discordDisplayName: input.discordDisplayName,
            discordUsername: input.discordUsername,
            name: profile?.name,
            birthYear: profile?.birthYear,
            playerId: matches.length === 1 ? matches[0].id : null,
            isAutoSync: false,
        };
        const [account] = await tx.insert(playerDiscordAccounts).values(values).onConflictDoUpdate({
            target: [playerDiscordAccounts.discordGuildId, playerDiscordAccounts.discordUserId],
            set: {
                discordDisplayName: values.discordDisplayName,
                discordUsername: values.discordUsername,
                name: profile?.name,
                birthYear: profile?.birthYear,
                playerId: profile ? values.playerId : undefined,
                isAutoSync: profile ? false : undefined,
                updatedAt: new Date(),
            },
            setWhere: isNull(playerDiscordAccounts.playerId),
        }).returning({id: playerDiscordAccounts.id, playerId: playerDiscordAccounts.playerId});
        return account;
    });
}

/** 입장한 서버의 등록 여부만 확인한다. 다른 서버의 등록 정보는 사용하지 않는다. */
export async function hasDiscordRegistration(params: DiscordRegistrationParams) {
    const [account] = await db.select({id: playerDiscordAccounts.id})
        .from(playerDiscordAccounts)
        .where(and(
            eq(playerDiscordAccounts.discordGuildId, params.discordGuildId),
            eq(playerDiscordAccounts.discordUserId, params.discordUserId),
            isNotNull(playerDiscordAccounts.playerId),
            isNotNull(playerDiscordAccounts.name),
            isNotNull(playerDiscordAccounts.birthYear),
        )).limit(1);
    return Boolean(account);
}

/** 요청한 서버·사용자에 연결된 기존 등록 정보로만 재시도한다. */
export async function findDiscordNicknameTarget(params: DiscordRegistrationParams): Promise<DiscordNicknameTarget | null> {
    const [row] = await db.select({account: playerDiscordAccounts, pubgName: players.name})
        .from(playerDiscordAccounts)
        .innerJoin(players, eq(players.id, playerDiscordAccounts.playerId))
        .where(and(
            eq(playerDiscordAccounts.discordGuildId, params.discordGuildId),
            eq(playerDiscordAccounts.discordUserId, params.discordUserId),
        )).limit(1);
    if (!row || row.account.name === null || row.account.birthYear === null) return null;
    return {...row.account, name: row.account.name, birthYear: row.account.birthYear, pubgName: row.pubgName};
}

/** Discord API가 반환한 실제 표시 이름과 사용자명을 반영한다. */
export async function updateDiscordAccountNames(
    accountId: string,
    names: { discordDisplayName: string; discordUsername: string },
) {
    const [account] = await db.update(playerDiscordAccounts)
        .set({
            ...names,
            nicknameStatus: "completed",
            lastAppliedNickname: names.discordDisplayName,
            nicknameError: null,
            updatedAt: new Date(),
        })
        .where(eq(playerDiscordAccounts.id, accountId))
        .returning();
    if (!account) throw new Error("Registered Discord account no longer exists.");
    return account;
}

export async function updateDiscordNicknameStatus(
    accountId: string,
    status: "pending" | "failed",
    error: string | null = null,
) {
    const [account] = await db.update(playerDiscordAccounts)
        .set({nicknameStatus: status, nicknameError: error, updatedAt: new Date()})
        .where(eq(playerDiscordAccounts.id, accountId))
        .returning();
    if (!account) throw new Error("Registered Discord account no longer exists.");
}

/** 이번에 조회한 플레이어의 자동 동기화가 켜진 Discord 계정만 가져온다. */
export async function findDiscordNicknameTargets(
    accountIds: string[],
    platform: PubgPlatform,
    database: DatabaseClient = db,
): Promise<DiscordNicknameTarget[]> {
    if (accountIds.length === 0) return [];
    const rows = await database.select({
        id: playerDiscordAccounts.id,
        discordGuildId: playerDiscordAccounts.discordGuildId,
        discordUserId: playerDiscordAccounts.discordUserId,
        name: playerDiscordAccounts.name,
        birthYear: playerDiscordAccounts.birthYear,
        nicknameStatus: playerDiscordAccounts.nicknameStatus,
        lastAppliedNickname: playerDiscordAccounts.lastAppliedNickname,
        pubgName: players.name,
    }).from(playerDiscordAccounts)
        .innerJoin(players, eq(players.id, playerDiscordAccounts.playerId))
        .where(and(
            inArray(players.pubgAccountId, [...new Set(accountIds)]),
            eq(players.platform, platform),
            eq(playerDiscordAccounts.isAutoSync, true),
            isNotNull(playerDiscordAccounts.name),
            isNotNull(playerDiscordAccounts.birthYear),
        ));
    return rows.filter((row): row is DiscordNicknameTarget => row.name !== null && row.birthYear !== null);
}

/** 클랜 소속과 관계없이 플레이어·서버 기준으로 연동 계정을 찾는다. */
export async function findDiscordAccountsForPlayers(
    accountIds: string[], platform: PubgPlatform, guildId: string, database: DatabaseClient = db,
) {
    if (accountIds.length === 0) return [];
    return database.select({
        pubgAccountId: players.pubgAccountId,
        discordUserId: playerDiscordAccounts.discordUserId,
        discordDisplayName: playerDiscordAccounts.discordDisplayName,
    }).from(playerDiscordAccounts)
        .innerJoin(players, eq(players.id, playerDiscordAccounts.playerId))
        .where(and(
            inArray(players.pubgAccountId, accountIds), eq(players.platform, platform),
            eq(playerDiscordAccounts.discordGuildId, guildId),
        ));
}

function isUniqueViolation(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;
    if ("code" in error && error.code === "23505") return true;
    return "cause" in error && error.cause !== error && isUniqueViolation(error.cause);
}

/** 플레이어와 등록 정보를 함께 저장하며, 클랜 가입 행은 만들거나 갱신하지 않는다. */
export async function linkDiscordAccount(input: LinkDiscordAccountInput, database: DatabaseClient = db) {
    try {
        return await database.transaction(async (tx) => {
            const now = new Date();
            const [player] = await tx.insert(players).values({
                pubgAccountId: input.player.accountId,
                name: input.player.name,
                platform: input.player.platform,
                pubgClanId: input.player.clanId,
            }).onConflictDoUpdate({
                target: [players.platform, players.pubgAccountId],
                set: {name: input.player.name, pubgClanId: input.player.clanId, lastSyncedAt: now},
            }).returning();

            const [discordLink] = await tx.select({playerId: playerDiscordAccounts.playerId})
                .from(playerDiscordAccounts).where(and(
                    eq(playerDiscordAccounts.discordGuildId, input.discordGuildId),
                    eq(playerDiscordAccounts.discordUserId, input.discordUserId),
                )).limit(1);
            if (discordLink?.playerId && discordLink.playerId !== player.id) {
                throw new ConflictError("이 Discord 계정은 이미 등록되어있습니다.");
            }

            const [playerLink] = await tx.select({discordUserId: playerDiscordAccounts.discordUserId})
                .from(playerDiscordAccounts).where(and(
                    eq(playerDiscordAccounts.playerId, player.id),
                    eq(playerDiscordAccounts.discordGuildId, input.discordGuildId),
                )).limit(1);
            if (playerLink && playerLink.discordUserId !== input.discordUserId) {
                throw new ConflictError("이 Discord 계정은 이미 등록되어있습니다.");
            }

            const [account] = await tx.insert(playerDiscordAccounts).values({
                playerId: player.id,
                discordGuildId: input.discordGuildId,
                discordUserId: input.discordUserId,
                discordDisplayName: input.discordDisplayName,
                discordUsername: input.discordUsername,
                name: input.name,
                birthYear: input.birthYear,
                isAutoSync: input.isAutoSync ?? true,
            }).onConflictDoUpdate({
                target: [playerDiscordAccounts.discordGuildId, playerDiscordAccounts.discordUserId],
                set: {
                    playerId: player.id,
                    discordDisplayName: input.discordDisplayName || undefined,
                    discordUsername: input.discordUsername || undefined,
                    name: input.name,
                    birthYear: input.birthYear,
                    isAutoSync: input.isAutoSync,
                    updatedAt: now,
                },
                // 동시 요청에서도 기존 계정 연결을 다른 플레이어로 바꾸지 않는다.
                setWhere: or(isNull(playerDiscordAccounts.playerId), eq(playerDiscordAccounts.playerId, player.id)),
            }).returning();
            if (!account) throw new ConflictError("Discord 계정의 연결 정보를 다시 확인해 주세요.");
            return {account, player};
        });
    } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("이미 다른 계정과 연결되어 있습니다.");
        throw error;
    }
}
