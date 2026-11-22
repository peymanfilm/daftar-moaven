"use client";

// مدیریت «الگوهای رویداد» در وب — چرخهٔ کامل:
// فهرست + جست‌وجوی فارسی، ساخت الگوی نو از صفر، ویرایش، حذف با تأیید،
// و «استفاده» = بازکردن فرم ثبت رویداد با پیش‌پرکردن دادهٔ قابل استفادهٔ مجدد
// (تاریخ اجرای جدید همیشه باید در فرم تعیین شود).
// مجوزها هم‌راستا با سرور: فهرست = همهٔ واردشده‌ها؛ ویرایش/حذف = سازنده یا دفتر.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { deleteMeetingTemplate, fetchMeetingTemplates } from "@/lib/admin-api";
import type { MeetingTemplate } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { norm } from "@/lib/persian";
import { fmtTime, toFa } from "@/lib/format";
import { errorMessage } from "@/lib/api";
import { AdminButton, AdminCard, EmptyState } from "../ui";
import { TemplateFormDialog } from "./TemplateFormDialog";

export function TemplatesManager({
  users,
  onUse,
}: {
  users: ServerUser[];
  /** استفاده از الگو — فرم ثبت رویداد با دادهٔ الگو باز می‌شود */
  onUse: (t: MeetingTemplate) => void;
}) {
  const [templates, setTemplates] = useState<MeetingTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<MeetingTemplate | "new" | null>(null);
  const [deleting, setDeleting] = useState<MeetingTemplate | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTemplates(await fetchMeetingTemplates());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const n = norm(query.trim());
    if (!n) return templates;
    return templates.filter((t) =>
      [t.name, t.title, t.location, t.agenda ?? ""].some((f) => norm(f).includes(n)),
    );
  }, [templates, query]);

  return (
    <AdminCard>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3.5">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-extrabold">
            <Bookmark size={16} className="text-cprimary" aria-hidden />
            الگوهای رویداد
          </h3>
          <p className="mt-0.5 text-[12.5px] text-cmuted">
            برای رویدادهای پرتکرار با تاریخ نامنظم (مثل شورای مدیران) — ویرایش/حذف الگو اثری بر رویدادهای ساخته‌شده ندارد
          </p>
        </div>
        <AdminButton tone="primary" onClick={() => setEditing("new")}>
          <Plus size={13} />
          الگوی جدید
        </AdminButton>
      </div>

      {/* جست‌وجو */}
      {templates.length > 0 && (
        <div className="px-4 pt-3.5">
          <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 focus-within:border-cprimary/60">
            <Search size={16} className="shrink-0 text-cmuted" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجو در نام، عنوان، مکان، دستور جلسه…"
              aria-label="جست‌وجوی الگوها"
              className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
            />
            {query.trim() && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-cmuted hover:bg-ccard hover:text-ctext"
                aria-label="پاک‌کردن جست‌وجو"
              >
                <X size={13} aria-hidden />
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <EmptyState icon={<RefreshCw size={20} className="animate-spin" />} title="در حال بارگذاری الگوها…" />
      ) : templates.length === 0 ? (
        <EmptyState
          icon={<Bookmark size={20} />}
          title="هنوز الگویی ذخیره نشده"
          hint="با «الگوی جدید» بسازید، یا از مرحلهٔ آخر فرم ثبت رویداد «ذخیره به‌عنوان الگو» را بزنید"
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Search size={20} />} title="الگویی با این عبارت پیدا نشد" />
      ) : (
        <ul className="divide-y divide-cborder/60 px-4">
          {filtered.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
                <Bookmark size={17} className="text-cprimary" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-extrabold">{t.name}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 truncate text-[12px] font-bold text-cmuted">
                  <span className="num">{fmtTime(t.start)}–{fmtTime(t.end)}</span>
                  <span>· {t.title}</span>
                  <span>· {t.location}</span>
                  <span className="num flex items-center gap-0.5">
                    · <Users size={11} aria-hidden />
                    {toFa(t.participants?.length ?? 0)} عضو
                  </span>
                  {t.createdByName && <span>· {t.createdByName}</span>}
                  {t.lastUsedAt && (
                    <span className="num">· آخرین استفاده {new Date(t.lastUsedAt).toLocaleDateString("fa-IR")}</span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <AdminButton tone="primary" onClick={() => onUse(t)} title="ثبت رویداد از روی این الگو">
                  <Check size={13} />
                  استفاده
                </AdminButton>
                <AdminButton onClick={() => setEditing(t)} title="ویرایش الگو">
                  <Pencil size={13} />
                </AdminButton>
                <AdminButton
                  onClick={() => setDeleting(t)}
                  className="!border-cdanger/40 !text-cdanger hover:!bg-cdanger/10"
                  title="حذف الگو"
                >
                  <Trash2 size={13} />
                </AdminButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* ویرایش‌گر/ساخت الگو */}
      {editing && (
        <TemplateFormDialog
          template={editing === "new" ? null : editing}
          users={users}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setTemplates((prev) => (isNew ? [saved, ...prev] : prev.map((x) => (x.id === saved.id ? saved : x))));
            setEditing(null);
          }}
        />
      )}

      {/* حذف با تأیید دوم */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/55" onClick={() => setDeleting(null)} />
          <div
            className="glass-card relative z-10 w-full max-w-[420px] p-5"
            style={{ animation: "screen-in .18s ease-out" }}
            role="dialog"
            aria-modal="true"
            aria-label="تأیید حذف الگو"
          >
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <Trash2 size={20} aria-hidden />
            </span>
            <h3 className="mt-3 text-center text-[16px] font-extrabold">حذف الگوی «{deleting.name}»؟</h3>
            <p className="mt-1 text-center text-[13px] leading-5 text-cmuted">
              الگو از کتابخانه حذف می‌شود؛ رویدادهایی که قبلاً از روی آن ساخته شده‌اند سرِ جای خود می‌مانند.
            </p>
            <div className="mt-4 flex gap-2">
              <AdminButton onClick={() => setDeleting(null)}>انصراف</AdminButton>
              <AdminButton
                tone="primary"
                className="!bg-cdanger"
                onClick={async () => {
                  try {
                    await deleteMeetingTemplate(deleting.id);
                    toast.success(`الگوی «${deleting.name}» حذف شد`);
                    setTemplates((prev) => prev.filter((x) => x.id !== deleting.id));
                  } catch (error) {
                    toast.error(errorMessage(error));
                  } finally {
                    setDeleting(null);
                  }
                }}
              >
                <Trash2 size={13} />
                حذف الگو
              </AdminButton>
            </div>
          </div>
        </div>
      )}
    </AdminCard>
  );
}
