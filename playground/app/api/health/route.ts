import { discordStatus } from "@/lib/discord/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const discord = discordStatus();
  return Response.json({ service: "bobo-playground", discord }, {
    status: discord === "ready" || discord === "disabled" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
