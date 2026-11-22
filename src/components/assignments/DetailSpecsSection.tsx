"use client";

import { Avatar } from "@/components/app/Avatar";
import { DOC_FIELD } from "@/lib/constants";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";
import { fmtTime, toFa } from "@/lib/format";
import { dateToKey, fmtJDate } from "@/lib/jalali";
import type { Assignment, Person } from "@/lib/types";

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-cborder/60 py-2 last:border-b-0">
      <span className="shrink-0 text-[13px] text-cmuted">{label}</span>
      {/* RTL: تراز پیش‌فرض (راست) — بدون text-left تا متن چندخطی فارسی درست بپیچد */}
      <span className="text-[14.5px] font-semibold">{children}</span>
    </div>
  );
}

export function DetailSpecsSection({
  a,
  executors,
  personById,
  dl,
}: {
  a: Assignment;
  executors: Person[];
  personById: (id: string) => Person;
  dl: ReturnType<typeof deadlineInfo>;
}) {
  return (
    <>
        {/* مشخصات */}
        <section className="glass-card px-4 py-2.5">
          <MetaRow label={DOC_FIELD[a.docType].dateLabel}>
            <span className="num">{fmtJDate(a.regDateKey)}</span>
          </MetaRow>
          <MetaRow label="ثبت‌کننده">
            <span className="text-[13.5px]">
              {a.createdByName ?? "—"}
              {a.createdByRole ? ` · ${a.createdByRole}` : ""}
            </span>
          </MetaRow>
          <MetaRow label="زمان ثبت">
            <span className="num text-[13.5px]">
              {fmtJDate(dateToKey(new Date(a.createdAt)))} — {fmtTime(new Date(a.createdAt).getHours() * 60 + new Date(a.createdAt).getMinutes())}
            </span>
          </MetaRow>
          <MetaRow label={executors.length > 1 ? "مجریان (پاسخگو)" : "مجری (پاسخگو)"}>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {executors.map((p) => (
                <span key={p.id} className="flex items-center gap-1.5">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={22} />
                  {p.name}
                </span>
              ))}
            </span>
          </MetaRow>
          <MetaRow label="ادارات کل همکار">
            {a.ccDgIds.length > 0 ? (
              <span className="text-[13.5px]">
                {a.ccDgIds
                  .map((id, i) => {
                    const p = personById(id);
                    return p.name === id ? a.ccDgNames?.[i] ?? id : p.name;
                  })
                  .join("، ")}
              </span>
            ) : (
              <span className="text-cmuted">ندارد</span>
            )}
          </MetaRow>
          <MetaRow label="مهلت اقدام">
            <span className={"num rounded-full px-2 py-0.5 text-[12px] font-bold " + deadlineChipClass(dl.tone)}>
              {dl.text}
            </span>
          </MetaRow>
          <MetaRow label="پایان مهلت">
            <span className="num">
              {fmtJDate(a.deadlineDateKey)} — ساعت {fmtTime(a.deadlineMin)}
            </span>
          </MetaRow>
          {a.status === "archived" && (
            <>
              <MetaRow label="تاریخ خاتمه">
                <span className="num">{a.closedDateKey ? fmtJDate(a.closedDateKey) : "—"}</span>
              </MetaRow>
              <MetaRow label="تاخیر/تعجیل">
                <span className="num">
                  {a.delayDays === undefined
                    ? "—"
                    : a.delayDays > 0
                      ? `${toFa(a.delayDays)} روز تاخیر`
                      : a.delayDays < 0
                        ? `${toFa(-a.delayDays)} روز تعجیل`
                        : "دقیقاً در موعد"}
                </span>
              </MetaRow>
              <MetaRow label="تاییدکننده نهایی">
                {a.finalApprover === "office" ? "مسئول دفتر معاونت" : "معاون"}
              </MetaRow>
            </>
          )}
          {a.extRequest && (
            <MetaRow label="درخواست تمدید">
              <span className="num text-cwarn">
                {fmtJDate(a.extRequest.newDateKey)} — ساعت {fmtTime(a.extRequest.newMin)}
              </span>
            </MetaRow>
          )}
          {a.extRejectedReason && (
            <MetaRow label="دلیل رد تمدید">
              <span className="text-cdanger">{a.extRejectedReason}</span>
            </MetaRow>
          )}
        </section>
    </>
  );
}
