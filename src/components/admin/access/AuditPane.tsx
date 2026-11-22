"use client";

// پن تاریخچهٔ تغییرات دسترسی — از AccessTab جدا شده (طرح تقسیم، ردیف ۲)
import { useCallback, useEffect, useMemo, useState } from "react";
import { History } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { fmtStamp } from "@/lib/format";
import { toFaDigits as toFa } from "@/lib/digits";
import { fetchAccessAudit, type AccessAuditRow } from "@/lib/admin-api";
import { AdminButton, Badge, EmptyState } from "../ui";
export function AuditPane() {
  const [rows, setRows] = useState<AccessAuditRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [skip, setSkip] = useState(0);
  const [kind, setKind] = useState<"all" | "role_changed" | "perm">("all");

  const load = useCallback(async (s: number) => {
    try {
      const d = await fetchAccessAudit(30, s);
      setError(null);
      setRows((prev) => (s === 0 ? d.rows : [...(prev ?? []), ...d.rows]));
      setTotal(d.total);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(0), 0);
    return () => clearTimeout(t);
  }, [load]);

  const actionLabel = (a: string) => (a === "role_changed" ? "تغییر نقش" : "تغییر مجوز");

  // فیلتر نوع اقدام — روی رکوردهای بارگذاری‌شده اعمال می‌شود
  const visibleRows = useMemo(
    () =>
      (rows ?? []).filter((r) =>
        kind === "all" ? true : kind === "role_changed" ? r.action === "role_changed" : r.action !== "role_changed",
      ),
    [rows, kind],
  );

  return (
    <div className="space-y-2">
      {error ? (
        <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
          {error}
        </p>
      ) : rows === null ? (
        <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<History size={22} />}
          title="هنوز تغییری ثبت نشده است"
          hint="هر تغییر نقش یا مجوز با ثبت دلیل، در همین تاریخچه ظاهر می‌شود."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="num text-[11.5px] font-semibold text-cmuted">
              {toFa(kind === "all" ? total : visibleRows.length)} رکورد ثبت‌شده — فقط‌خواندنی
            </p>
            <div
              className="flex flex-wrap gap-1.5 rounded-xl border border-cborder bg-ccard p-1"
              role="group"
              aria-label="فیلتر نوع تغییر"
            >
              {(
                [
                  ["all", "همه"],
                  ["role_changed", "تغییر نقش"],
                  ["perm", "تغییر مجوز"],
                ] as const
              ).map(([v, lbl]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setKind(v)}
                  aria-pressed={kind === v}
                  className={
                    "rounded-lg px-2.5 py-1.5 text-[12px] font-bold transition-colors " +
                    (kind === v ? "bg-cprimary-soft text-cprimary" : "text-csoft hover:bg-ccard2")
                  }
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          {visibleRows.length === 0 ? (
            <EmptyState
              icon={<History size={22} />}
              title="رکوردی با این فیلتر نیست"
              hint="از فیلتر «همه» استفاده کنید یا رکوردهای بیشتری بارگذاری کنید."
            />
          ) : (
            <ul className="grid gap-2 xl:grid-cols-2 xl:items-start">
              {visibleRows.map((r) => {
                const isRole = r.action === "role_changed";
                return (
                  <li key={r.id} className="relative overflow-hidden rounded-2xl border border-cborder bg-ccard2 px-3 py-2.5">
                    {/* نوار رنگ نوع اقدام — تمایز تغییر نقش از تغییر مجوز در یک نگاه */}
                    <span
                      aria-hidden
                      className="absolute inset-y-0 start-0 w-[3px]"
                      style={{ background: isRole ? "var(--primary)" : "color-mix(in srgb, var(--muted) 45%, transparent)" }}
                    />
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 ps-2">
                      <Badge tone={isRole ? "primary" : "neutral"}>{actionLabel(r.action)}</Badge>
                      <span className="num font-bold text-ctext">{fmtStamp(r.at)}</span>
                      <span className="text-[12px] font-semibold text-csoft">
                        توسط {r.actorName ?? "—"}
                        {r.actorRole ? ` (${r.actorRole})` : ""}
                      </span>
                    </div>
                    {/* مقدار پیشین ← مقدار جدید — چیپ‌های مقایسه‌ای با فلش جهت‌دار */}
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 ps-2 text-[12.5px] font-semibold text-cmuted">
                      {isRole ? (
                        <>
                          <span>کاربر:</span>
                          <span className="font-extrabold text-ctext">{r.targetUserName ?? "—"}</span>
                          <span>·</span>
                          <span className="rounded-md bg-cmuted/10 px-1.5 py-0.5 line-through decoration-cmuted/50">
                            {r.before?.role ?? "—"}
                          </span>
                          <span aria-hidden>←</span>
                          <span className="rounded-md bg-cprimary-soft px-1.5 py-0.5 font-extrabold text-cprimary">
                            {r.after?.role ?? r.targetRole ?? "—"}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>نقش:</span>
                          <span className="font-extrabold text-ctext">{r.targetRole ?? "—"}</span>
                          <span>·</span>
                          <span className="font-bold text-ctext">{r.permissionTitle ?? r.permissionId ?? "—"}</span>
                          <span className="rounded-md bg-cmuted/10 px-1.5 py-0.5">
                            {r.before?.enabled ? "فعال" : "غیرفعال"}
                          </span>
                          <span aria-hidden>←</span>
                          <span
                            className={
                              "rounded-md px-1.5 py-0.5 font-extrabold " +
                              (r.after?.enabled ? "bg-csuccess/12 text-csuccess" : "bg-cdanger/10 text-cdanger")
                            }
                          >
                            {r.after?.enabled ? "فعال" : "غیرفعال"}
                          </span>
                        </>
                      )}
                    </p>
                    {r.reason && (
                      <p className="mt-1.5 ps-2 text-[11.5px] font-semibold leading-5 text-csoft">
                        <span className="rounded-md bg-ccard px-1.5 py-0.5 text-[11px] font-bold text-cmuted">دلیل</span>{" "}
                        <span className="text-cmuted">{r.reason}</span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {rows.length < total && (
            <div className="pt-1 text-center">
              <AdminButton tone="ghost" onClick={() => {
                const next = skip + 30;
                setSkip(next);
                void load(next);
              }}>
                نمایش بیشتر
              </AdminButton>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─────────────────────────── تب اصلی ───────────────────────────

