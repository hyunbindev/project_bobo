import {randomBytes} from "node:crypto";

export type RadioTicketIdentity = {discordUserId: string; nickname: string; avatar: string | null; channelId?: string};
type Ticket = {identity: RadioTicketIdentity; expiresAt: number};
const store = globalThis as typeof globalThis & {playgroundRadioTickets?: Map<string, Ticket>};
const tickets = store.playgroundRadioTickets ??= new Map<string, Ticket>();

export function issueRadioTicket(identity: RadioTicketIdentity) {
    const now = Date.now();
    for (const [token, ticket] of tickets) {
        if (ticket.expiresAt <= now || ticket.identity.discordUserId === identity.discordUserId) tickets.delete(token);
    }
    const token = randomBytes(32).toString("base64url");
    tickets.set(token, {identity, expiresAt: now + 120_000});
    return token;
}

export function consumeRadioTicket(token: string): RadioTicketIdentity | undefined {
    if (!/^[\w-]{43}$/.test(token)) return;
    const ticket = tickets.get(token);
    if (!ticket) return;
    tickets.delete(token);
    if (Date.now() >= ticket.expiresAt) return;
    return ticket.identity;
}
