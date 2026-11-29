import { query } from "./db";

export async function loadAuditBundle(auditId, { withImages = true } = {}) {
  const photoCols = withImages ? "*" : "id, caption, lat, lng, accuracy, taken_at";
  const [stock, debtors, creditors, photos] = await Promise.all([
    query("SELECT * FROM stock_items WHERE audit_id = $1 ORDER BY id", [auditId]),
    query("SELECT * FROM debtors WHERE audit_id = $1 ORDER BY id", [auditId]),
    query("SELECT * FROM creditors WHERE audit_id = $1 ORDER BY id", [auditId]),
    query(`SELECT ${photoCols} FROM photos WHERE audit_id = $1 ORDER BY taken_at`, [auditId]),
  ]);
  return { stock, debtors, creditors, photos };
}
