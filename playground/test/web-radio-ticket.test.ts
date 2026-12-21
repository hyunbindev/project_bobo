import assert from "node:assert/strict";
import {test} from "node:test";
import {consumeRadioTicket, issueRadioTicket} from "../lib/discord/web-radio-ticket.ts";

const identity = {discordUserId: "123456789012345678", nickname: "Radio listener", avatar: null};

test("a radio ticket can only be redeemed once", () => {
    const ticket = issueRadioTicket(identity);
    assert.deepEqual(consumeRadioTicket(ticket), identity);
    assert.equal(consumeRadioTicket(ticket), undefined);
});

test("issuing a radio ticket invalidates the user's previous ticket", () => {
    const stale = issueRadioTicket(identity);
    const current = issueRadioTicket(identity);
    assert.equal(consumeRadioTicket(stale), undefined);
    assert.deepEqual(consumeRadioTicket(current), identity);
});

test("a radio ticket expires after two minutes", (context) => {
    context.mock.timers.enable({apis: ["Date"], now: 1000});
    const ticket = issueRadioTicket(identity);
    context.mock.timers.tick(120_000);
    assert.equal(consumeRadioTicket(ticket), undefined);
});
