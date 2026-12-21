import {readFile} from "node:fs/promises";
import {join} from "node:path";

import {pool} from "@/lib/db";

type BattleTotals = {
    matchCount: number;
    chickenCount: number;
    kills: number;
    knocks: number;
    damage: number;
    distanceKm: number;
    playedSeconds: number;
    weeklyMatches: {
        date: string;
        matches: number;
        cumulativeMatches: number;
        chickens: number;
        cumulativeChickens: number;
        playedSeconds: number;
        cumulativePlayedSeconds: number;
    }[];
    favoriteMaps: { mapName: string; matches: number }[];
    favoritePairs: { names: [string, string]; matches: number }[];
};

type GrowthEntry = { date: string; members: number };

export type RecapData = {
    battlesData: BattleTotals;
    weeklyGrowth: GrowthEntry[];
    roster: string[];
};

export async function getRecapData(): Promise<RecapData> {
    const [battlesSql, growthSql] = await Promise.all([
        readFile(join(process.cwd(), "app/recap/2026/battles.sql"), "utf8"),
        readFile(join(process.cwd(), "app/recap/2026/weekly-growth.sql"), "utf8"),
    ]);

    const [battles, growth, members] = await Promise.all([
        pool.query<BattleTotals>(battlesSql),
        pool.query<GrowthEntry>(growthSql),
        pool.query<{ name: string }>(`
            SELECT player.name
            FROM clan_members AS membership
                     JOIN clans AS clan ON clan.id = membership.clan_id
                     JOIN players AS player ON player.id = membership.player_id
            WHERE clan.tag = 'BOBO'
              AND membership.status = 'active'
            ORDER BY membership.joined_at, player.name, membership.id
        `),
    ]);

    return {
        battlesData: battles.rows[0],
        weeklyGrowth: growth.rows,
        roster: [...new Set(members.rows.map(({name}) => name))],
    };
}
