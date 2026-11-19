export type StatisticsAccessGrant = { kind: "membership" | "supervision"; canWrite: boolean };

export function statisticsGrantAllows(role: string, grant: StatisticsAccessGrant | null, write: boolean): boolean {
  if (!grant) return false;
  if (role === "boss") return grant.kind === "supervision" && !write;
  if (role === "director" || role === "expert" || role === "secretary") {
    return grant.kind === "membership" && (!write || grant.canWrite);
  }
  return false;
}
