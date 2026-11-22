"use client";

// نمای «دسترسی‌های من» در برگهٔ حساب — از SettingsScreen جدا شده (طرح تقسیم، ردیف ۱۲)
import type { EffectiveAccess } from "@/lib/admin-api";
export function MyAccessBody({ data, error }: { data: EffectiveAccess | null; error: string | null }) {
  if (error) {
    return (
      <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
        {error}
      </p>
    );
  }
  if (!data) {
    return <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>;
  }

  const groups = new Map<string, typeof data.permissions>();
  for (const p of data.permissions) {
    if (!groups.has(p.groupTitle)) groups.set(p.groupTitle, []);
    groups.get(p.groupTitle)!.push(p);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
        <span className="text-[13px] font-bold text-csoft">نقش فعال:</span>
        {data.roleLabel ? (
          <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-black text-cprimary">
            {data.roleLabel}
          </span>
        ) : (
          <span className="rounded-full bg-cwarn/12 px-2 py-0.5 text-[12px] font-black text-cwarn">بدون نقش فعال</span>
        )}
        <span className="text-[12px] font-semibold text-cmuted">({data.user.roleTitle})</span>
      </div>

      {data.permissions.length === 0 ? (
        <p className="rounded-xl border border-cborder bg-ccard2 px-3 py-4 text-center text-[13px] font-semibold text-cmuted">
          شما مجوز سازمانی فعالی ندارید.
        </p>
      ) : (
        [...groups.entries()].map(([group, perms]) => (
          <div key={group} className="rounded-xl border border-cborder bg-ccard2 p-3">
            <p className="mb-1.5 text-[12px] font-black text-csoft">{group}</p>
            <ul className="space-y-1">
              {perms.map((p) => (
                <li key={p.id} className="text-[12.5px] leading-5">
                  <span className="font-bold text-ctext">{p.title}</span>
                  <span className="font-semibold text-cmuted"> — دامنه: {p.domainLabel}</span>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}

      {data.constraints.length > 0 && (
        <div className="rounded-xl border border-cwarn/30 bg-cwarn/8 p-3">
          <p className="mb-1 text-[12px] font-black text-cwarn">محدودیت‌های مهم</p>
          <ul className="list-inside list-disc space-y-1 text-[11.5px] font-semibold leading-5 text-csoft">
            {data.constraints.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-cborder bg-ccard2 p-3">
        <p className="mb-1 text-[12px] font-black text-cmuted">قابلیت‌های هنوز پیاده‌سازی‌نشده</p>
        <ul className="list-inside list-disc space-y-1 text-[11px] font-semibold leading-5 text-cmuted">
          {data.pending.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
