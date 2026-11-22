"use client";

// دیالوگ «دسترسی‌های من» — از AccessTab جدا شده (طرح تقسیم، ردیف ۲)
import { useEffect, useMemo, useState } from "react";
import { errorMessage } from "@/lib/api";
import { fetchEffective, type EffectiveAccess } from "@/lib/admin-api";
import { AdminDialog, Badge } from "../ui";
function EffectiveView({ data }: { data: EffectiveAccess }) {
  const groups = useMemo(() => {
    const m = new Map<string, typeof data.permissions>();
    for (const p of data.permissions) {
      if (!m.has(p.group)) m.set(p.group, []);
      m.get(p.group)!.push(p);
    }
    return [...m.entries()];
  }, [data]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
        <span className="text-[13px] font-bold text-csoft">نقش فعال:</span>
        {data.roleLabel ? (
          <Badge tone="primary">{data.roleLabel}</Badge>
        ) : (
          <Badge tone="warn">بدون نقش فعال</Badge>
        )}
        <span className="text-[12px] font-semibold text-cmuted">({data.user.roleTitle})</span>
      </div>

      {data.permissions.length === 0 ? (
        <p className="rounded-xl border border-cborder bg-ccard2 px-3 py-4 text-center text-[13px] font-semibold text-cmuted">
          این کاربر مجوز سازمانی فعالی ندارد.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 md:items-start">
          {groups.map(([group, perms]) => (
            <div key={group} className="rounded-xl border border-cborder bg-ccard2 p-3">
              <p className="mb-2 text-[12.5px] font-black text-csoft">{group}</p>
              <ul className="space-y-1.5">
                {perms.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
                    <span className="font-bold text-ctext">{p.title}</span>
                    <span className="font-semibold text-cmuted">— دامنه: {p.domainLabel}</span>
                    {p.lockedOn && <Badge tone="primary">حفاظت‌شده</Badge>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {data.constraints.length > 0 && (
        <div className="rounded-xl border border-cwarn/30 bg-cwarn/8 p-3">
          <p className="mb-1.5 text-[12.5px] font-black text-cwarn">محدودیت‌های مهم</p>
          <ul className="list-inside list-disc space-y-1 text-[12px] font-semibold leading-5 text-csoft">
            {data.constraints.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-cborder bg-ccard2 p-3">
        <p className="mb-1.5 text-[12.5px] font-black text-cmuted">قابلیت‌های هنوز پیاده‌سازی‌نشده</p>
        <ul className="list-inside list-disc space-y-1 text-[11.5px] font-semibold leading-5 text-cmuted">
          {data.pending.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** دیالوگ دسترسی مؤثر — در تب کنترل دسترسی و در «دسترسی‌های من» AdminShell استفاده می‌شود */
export function EffectiveDialog({ userId, name, onClose }: { userId?: string; name: string; onClose: () => void }) {
  const [data, setData] = useState<EffectiveAccess | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const d = await fetchEffective(userId);
        if (alive) setData(d);
      } catch (e) {
        if (alive) setError(errorMessage(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  return (
    <AdminDialog open onClose={onClose} title={`دسترسی مؤثر — ${name}`} subtitle="خروجی مستقیم policy engine سرور" wide>
      {error ? (
        <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
          {error}
        </p>
      ) : data ? (
        <EffectiveView data={data} />
      ) : (
        <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>
      )}
    </AdminDialog>
  );
}

// ─────────────────────────── ویرایشگر اورراید کاربر ───────────────────────────

/**
 * دیالوگ اعطا/سلب مجوز برای «کاربر خاص» — اورراید مقدم بر مجوز نقش ثبت می‌شود.
 * هر سوییچ: مؤثر فعلی (اورراید اگر هست، وگرنه نقش)؛ بازگشت به مجوز نقش با
 * بردن سوییچ به همان مقدارِ نقش انجام می‌شود (اورراید حذف می‌شود). ذخیره با
 * دلیل الزامی + نسخهٔ انتظاری و ابطال نشست‌های کاربر هدف.
 */
