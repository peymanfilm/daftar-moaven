import type { ImportRow } from "./assignment-import";
import type { DocType } from "./types";

export type ImportBatch = { requestKey: string; type: DocType; marker: string; columns: string[]; rows: ImportRow[] };
export type ImportRecovery = { requestKey: string; type: DocType; digest: string };

export async function importBatchDigest(batch: ImportBatch): Promise<string> {
  const payload = JSON.stringify({ type: batch.type, marker: batch.marker, columns: batch.columns, rows: batch.rows });
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function parseImportRecovery(value: string): ImportRecovery {
  const input: unknown = JSON.parse(value);
  if (!input || typeof input !== "object") throw new Error("اطلاعات بازیابی درخواست نامعتبر است");
  const record = input as Record<string, unknown>;
  if (typeof record.requestKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(record.requestKey) || typeof record.type !== "string" || !["note", "council", "memo", "verbal"].includes(record.type) || typeof record.digest !== "string" || !/^[0-9a-f]{64}$/.test(record.digest)) throw new Error("اطلاعات بازیابی درخواست نامعتبر است");
  return { requestKey: record.requestKey, type: record.type as DocType, digest: record.digest };
}
