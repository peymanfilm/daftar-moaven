"use client";

// فهرست گیرندگان پیامک (موبایل) — انتخاب/لغو انتخاب هر گیرنده؛ بخشی از برگهٔ InviteSmsSheet

import { Check } from "lucide-react";
import type { SmsRecipient } from "@/lib/endpoints";

export function InviteSmsRecipientList({
  recipients,
  selected,
  onToggle,
}: {
  recipients: SmsRecipient[];
  /** کلیدهای گیرندگان انتخاب‌شده */
  selected: Set<string>;
  /** تغییر وضعیت انتخاب یک گیرنده */
  onToggle: (key: string) => void;
}) {
  return (
    <div className="slim-scroll max-h-[36dvh] space-y-1.5 overflow-y-auto">
      {recipients.map((r) => {
        const sel = r.valid && selected.has(r.key);
        return (
          <button
            key={r.key}
            type="button"
            disabled={!r.valid}
            onClick={() => onToggle(r.key)}
            className={
              "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right transition-colors " +
              (!r.valid
                ? "border-dashed border-cborder bg-ccard/40 text-cmuted opacity-60"
                : sel
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft")
            }
          >
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-bold">{r.name}</span>
              {r.phone && <span dir="ltr" className="num block text-[11px] text-cmuted">{r.phone}</span>}
            </span>
            <span
              className={"flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 " + (sel ? "border-cprimary bg-cprimary text-white" : "border-cmuted/40 text-transparent")}
              aria-hidden
            >
              <Check size={13} strokeWidth={3} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
