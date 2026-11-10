"use client";

// برگهٔ «استفاده از الگو» — کتابخانهٔ الگوهای رویداد پرتکرار با تاریخ نامنظم
// (مثل «شورای مدیران»). انتخاب الگو، فرم را با دادهٔ قابل استفادهٔ مجدد پیش‌پر
// می‌کند و کاربر فقط تاریخ/ساعت اجرای جدید را تأیید می‌کند.
// استفاده از الگو و انتخاب اعضا تابع همان مجوزهای ثبت رویداد است.

import { useCallback, useEffect, useState } from "react";
import { Bookmark, ChevronLeft, RefreshCw, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import {
  deleteMeetingTemplate,
  fetchMeetingTemplates,
  type MeetingTemplate,
} from "@/lib/endpoints";
import { meetingBadgeLabel, type Meeting } from "@/lib/types";
import { fmtTime, toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import { dayKeyInTz } from "@/lib/now";
import { useMe } from "@/hooks/use-people";
import { isAdminRole } from "@/lib/store";
import { Sheet } from "@/components/app/Pickers";

export function TemplateSheet({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (t: MeetingTemplate) => void;
}) {
  const me = useMe();
  const isOffice = isAdminRole(me);
  const [templates, setTemplates] = useState<MeetingTemplate[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTemplates(await fetchMeetingTemplates());
    } catch {
      toast.error("بارگذاری الگوها ناموفق بود");
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const remove = async (t: MeetingTemplate) => {
    try {
      await deleteMeetingTemplate(t.id);
      toast.success(`الگوی «${t.name}» حذف شد`);
      setTemplates((prev) => prev?.filter((x) => x.id !== t.id) ?? null);
    } catch {
      toast.error("حذف الگو ناموفق بود");
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="استفاده از الگو">
      <div className="pb-4">
        <p className="mb-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12px] leading-5 text-cmuted">
          با انتخاب الگو، عنوان، اعضا، مکان و تنظیمات به‌طور خودکار پر می‌شود؛ همه‌چیز پیش از ثبت قابل تغییر است و
          <span className="font-extrabold text-csoft"> تاریخ و ساعت اجرای جدید</span> را شما تعیین می‌کنید.
        </p>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[13px] font-bold text-cmuted">
            <RefreshCw size={15} className="animate-spin" aria-hidden />
            در حال بارگذاری الگوها…
          </div>
        ) : (templates?.length ?? 0) === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-cborder bg-ccard2 px-4 py-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cprimary-soft">
              <Bookmark size={20} className="text-cprimary" aria-hidden />
            </span>
            <p className="text-[14px] font-extrabold text-ctext">هنوز الگویی ذخیره نشده</p>
            <p className="max-w-[250px] text-[12px] leading-5 text-cmuted">
              رویدادهای پرتکرار (مثل شورا یا هیئت) را یک‌بار کامل ثبت کنید و از صفحهٔ جزئیات یا مرحلهٔ
              آخر فرم، «ذخیره به‌عنوان الگو» را بزنید.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {templates!.map((t) => (
              <li key={t.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(t);
                    onClose();
                  }}
                  className="flex min-h-[64px] min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-all hover:border-cprimary/50 active:scale-[0.99]"
                  aria-label={`استفاده از الگو ${t.name}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
                    <Bookmark size={17} className="text-cprimary" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-extrabold text-ctext">{t.name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] font-bold text-cmuted">
                      <span className="num">{fmtTime(t.start)}–{fmtTime(t.end)}</span>
                      · {meetingBadgeLabel(t.type)}
                      · <span className="num flex items-center gap-0.5"><Users size={10} aria-hidden />{toFa(t.participants?.length ?? 0)}</span>
                      {t.lastUsedAt ? (
                        <span className="num">· آخرین استفاده {fmtJDate(dayKeyInTz(new Date(t.lastUsedAt)), { withYear: false })}</span>
                      ) : null}
                    </span>
                  </span>
                  <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
                </button>
                {(isOffice || t.createdById === me?.id) && (
                  <button
                    type="button"
                    onClick={() => void remove(t)}
                    className="flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cdanger/40 hover:text-cdanger"
                    aria-label={`حذف الگو ${t.name}`}
                  >
                    <Trash2 size={15} aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}

/** تبدیل رویداد به ورودی الگو — بدون دادهٔ اختصاصی اجرا (وضعیت/پاسخ‌ها/یادداشت) */
export function meetingToTemplateInput(m: Meeting, name: string) {
  return {
    name,
    title: m.title,
    type: m.type,
    start: m.start,
    end: m.end,
    location: m.location,
    locationAddress: m.locationAddress ?? null,
    locationNotes: m.locationNotes ?? null,
    agenda: m.agenda ?? null,
    mealEnabled: Boolean(m.mealEnabled),
    mealType: m.mealType ?? null,
    mealNotes: m.mealNotes ?? null,
    term: m.term ?? null,
    courseName: m.courseName ?? null,
    participants: m.participants.map((p) => ({ userId: p.personId, ...(p.role ? { role: p.role } : {}) })),
    guests: (m.guests ?? []).map((g) => ({
      name: g.name,
      position: g.position ?? null,
      org: g.org ?? null,
      mobile: g.mobile ?? null,
      role: g.role ?? "member",
      contactId: g.contactId ?? null,
    })),
    organizerUnitId: m.organizerUnitId ?? null,
    hostUnitId: m.hostUnitId ?? null,
    relatedUnitIds: m.relatedUnitIds ?? [],
  };
}
