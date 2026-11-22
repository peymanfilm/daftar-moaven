// موارد مشترک نواحی کنترل دسترسی — از access.ts جدا شده (طرح تقسیم، ردیف ۲۱)
export const ASSIGNABLE_ROLES = ["boss", "secretary", "director"] as const;
export interface ActorLike {
  id: string;
  name: string;
  userRole: string;
}
