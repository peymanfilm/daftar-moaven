// ساخت فهرست نامزدهای مجری/رونوشت — از CreateAssignmentDialog جدا شده (جابجایی مکانیکی؛
// تابع خالص فقط به users و editing وابسته است، به state دسترسی ندارد).
import type { Assignment } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import type { Candidate } from "./doc-types";

export function buildCandidates(users: ServerUser[], editing: Assignment | undefined): Candidate[] {
  // مجریان فقط مدیرکل‌های فعال + دفتر — «معاون پژوهش» و سایر نقش‌ها از فهرست حذف شده‌اند (کنترل سروری هم دارد)
  const directors = users.filter((u) => u.userRole === "director" && !u.deleted);
  // گزینهٔ «دفتر» به موجودیت واقعی متصل است: کاربر مسئول دفتر معاونت — مجری یا رونوشت
  const office = users.find((u) => u.userRole === "secretary" && !u.deleted);
  // یک بخش مشترک «مجری و رونوشت» — به‌جای نوشتن دوبارهٔ ادارات کل در دو فهرست
  const candidates: Candidate[] = [
    ...directors.map((d) => ({ id: d.id, label: d.roleTitle, avatarName: d.name, photo: d.photo, color: d.color })),
    ...(office ? [{ id: office.id, label: "دفتر", avatarName: office.name, photo: office.photo, color: office.color }] : []),
  ];
  // در ویرایش: مجریان/رونوشت‌های زمان ثبت که دیگر در فهرست فعال نیستند به‌صورت «حفاظت‌شده» دیده می‌شوند؛
  // نقششان بدون لمس صریح بازنویسی نمی‌شود (هم‌سابق با دیالوگ ویرایش پیشین)
  if (editing) {
    const storedExecIds = editing.mainDgIds?.length ? editing.mainDgIds : [editing.mainDgId];
    const storedExecNames = editing.mainDgNames?.length
      ? editing.mainDgIds?.length
        ? editing.mainDgNames
        : [editing.mainDgName ?? editing.mainDgNames[0] ?? null]
      : [editing.mainDgName ?? null];
    storedExecIds.forEach((id, i) => {
      if (!candidates.some((c) => c.id === id)) {
        const name = storedExecNames[i] ?? id;
        candidates.push({
          id,
          label: `${name} (زمان ثبت)`,
          avatarName: name,
          photo: null,
          color: "var(--cmuted)",
          preserved: true,
        });
      }
    });
    (editing.ccDgIds ?? []).forEach((id, i) => {
      if (!candidates.some((c) => c.id === id)) {
        const name = editing.ccDgNames?.[i] ?? id;
        candidates.push({
          id,
          label: `${name} (زمان ثبت)`,
          avatarName: name,
          photo: null,
          color: "var(--cmuted)",
          preserved: true,
        });
      }
    });
  }
  return candidates;
}
