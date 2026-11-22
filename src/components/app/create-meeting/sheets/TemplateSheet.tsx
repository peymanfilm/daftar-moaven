"use client";

// کتابخانهٔ «الگوهای رویداد» — چرخهٔ کامل مدیریت در موبایل
//  • فهرست + جست‌وجوی فارسی (نرمال‌سازی ی/ي، ک/ك، فاصله)
//  • ساخت الگوی نو از صفر (بدون نیاز به رویداد قبلی)
//  • ویرایش الگو (نام/عنوان/نوع/ساعت/مکان/دستور جلسه/پذیرایی/تدریس/اعضا)
//  • حذف با تأیید دوم
//  • استفاده برای ثبت رویداد — تاریخ/ساعت اجرای جدید را کاربر صریحاً تعیین می‌کند
// مجوزها: فهرست = همهٔ واردشده‌ها؛ ویرایش/حذف = سازندهٔ الگو یا دفتر (هم‌راستا با سرور)

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteMeetingTemplate,
  fetchMeetingTemplates,
  type MeetingTemplate,
} from "@/lib/endpoints";
import { useMe } from "@/hooks/use-people";
import { isAdminRole } from "@/lib/store";
import { norm } from "@/lib/persian";
import { Sheet } from "@/components/app/Pickers";
import { meetingToTemplateInput } from "./TemplateSheetHelpers";
import { TemplateList } from "./TemplateList";
import { TemplateEditorSheet } from "./TemplateEditorSheet";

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
  const [query, setQuery] = useState("");

  // حالت‌های مدیریت
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<MeetingTemplate | null>(null); // null = الگوی نو
  const [deleting, setDeleting] = useState<MeetingTemplate | null>(null);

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

  // جست‌وجوی نرمال‌شدهٔ فارسی — سمت کلاینت روی فهرست کامل (سرور هم q را پشتیبانی می‌کند)
  const filtered = useMemo(() => {
    const list = templates ?? [];
    const n = norm(query.trim());
    if (!n) return list;
    return list.filter((t) => [t.name, t.title, t.location, t.agenda ?? ""].some((f) => norm(f).includes(n)));
  }, [templates, query]);

  const remove = async (t: MeetingTemplate) => {
    try {
      await deleteMeetingTemplate(t.id);
      toast.success(`الگوی «${t.name}» حذف شد`);
      setTemplates((prev) => prev?.filter((x) => x.id !== t.id) ?? null);
      setDeleting(null);
    } catch {
      toast.error("حذف الگو ناموفق بود");
    }
  };

  const openCreate = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const openEdit = (t: MeetingTemplate) => {
    setEditing(t);
    setEditorOpen(true);
  };

  return (
    <Sheet open={open} onClose={onClose} title="الگوهای رویداد">
      <div className="pb-4">
        <p className="mb-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12px] leading-5 text-cmuted">
          برای رویدادهای پرتکرار با تاریخ نامنظم (مثل شورای مدیران) الگو بسازید؛ انتخاب الگو، عنوان، اعضا، مکان و
          تنظیمات را پر می‌کند و <span className="font-extrabold text-csoft">تاریخ و ساعت اجرای جدید</span> را شما تعیین
          می‌کنید. ویرایش یا حذف الگو، رویدادهای قبلاً ساخته‌شده را تغییر نمی‌دهد.
        </p>

        {/* ساخت الگوی نو از صفر — بدون نیاز به رویداد قبلی */}
        <button
          type="button"
          onClick={openCreate}
          className="mb-3 flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          <Plus size={16} strokeWidth={2.5} aria-hidden />
          الگوی جدید
        </button>

        <TemplateList
          templates={templates}
          filtered={filtered}
          loading={loading}
          query={query}
          setQuery={setQuery}
          isOffice={isOffice}
          me={me}
          onSelect={onSelect}
          onClose={onClose}
          openEdit={openEdit}
          setDeleting={setDeleting}
        />
      </div>

      {/* ویرایش‌گر الگو — ساخت از صفر یا ویرایش الگوی موجود */}
      {editorOpen && (
        <TemplateEditorSheet
          template={editing}
          onClose={() => setEditorOpen(false)}
          onSaved={(saved, isNew) => {
            setTemplates((prev) => {
              const base = prev ?? [];
              return isNew ? [saved, ...base] : base.map((x) => (x.id === saved.id ? saved : x));
            });
            setEditorOpen(false);
          }}
        />
      )}

      {/* حذف با تأیید دوم — ویرایش/حذف الگو اثری بر رویدادهای ساخته‌شده ندارد */}
      {deleting && (
        <div className="absolute inset-0 z-[60] flex items-end justify-center p-4 sm:items-center">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setDeleting(null)} />
          <div className="glass-card relative z-10 w-full max-w-[380px] p-5" style={{ animation: "screen-in .2s ease-out" }}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <Trash2 size={22} aria-hidden />
            </span>
            <h3 className="mt-3 text-center text-[16px] font-extrabold">حذف الگوی «{deleting.name}»؟</h3>
            <p className="mt-1 text-center text-[13px] leading-5 text-cmuted">
              الگو از کتابخانه حذف می‌شود؛ رویدادهایی که قبلاً از روی آن ساخته شده‌اند سرِ جای خود می‌مانند.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="min-h-[46px] flex-1 rounded-xl border border-cborder bg-ccard2 text-[14.5px] font-bold text-csoft"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => void remove(deleting)}
                className="min-h-[46px] flex-1 rounded-xl bg-cdanger text-[14.5px] font-bold text-white"
              >
                حذف الگو
              </button>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}

// re-export برای سازگاری با مسیرهای import فعلی
export { meetingToTemplateInput };
