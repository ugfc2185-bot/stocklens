import { withUser, requirePartner } from "@/lib/api";
import { dumpFirm } from "@/lib/backup";

export const runtime = "nodejs";

// Partner-only download of the firm's complete data as JSON.
export const GET = withUser(async (_req, _ctx, user) => {
  requirePartner(user);
  const data = await dumpFirm(user.firm_id);
  const safe = (user.firm || "firm").replace(/[^a-z0-9]+/gi, "_").slice(0, 40);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="StockLens_${safe}_${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
