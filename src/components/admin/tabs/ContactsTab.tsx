"use client";

// تب دفترچهٔ مخاطبین سازمانی — افزودن، ویرایش، حذف، جست‌وجو، ورود گروهی
// (CSV/vCard با پیش‌نمایش و انتخاب) و اتصال اختیاری به گوگل (فقط با پیکربندی سرور)
//
// مخاطبین مشترک وب و موبایل‌اند؛ حذف مخاطب سابقهٔ جلسات قبلی را نمی‌شکند.

import { useEffect, useMemo, useState } from "react";
import {
  BookUser,
  Cloud,
  FileUp,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteContact,
  fetchContacts,
  fetchGoogleStatus,
  googleConnectUrl,
  googleDisconnect,
  type GoogleStatus,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Contact } from "@/lib/types";
import { toFa } from "@/lib/format";
import { norm } from "@/lib/persian";
import { AdminButton, AdminCard, CardHeader, EmptyState } from "../ui";
import { ContactFormDialog } from "./ContactFormDialog";
import { ImportDialog } from "./ImportDialog";

export function ContactsTab() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [formTarget, setFormTarget] = useState<{ mode: "create" } | { mode: "edit"; contact: Contact } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [google, setGoogle] = useState<GoogleStatus | null>(null);

  const load = async () => {
    try {
      setContacts(await fetchContacts());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    void (async () => {
      try {
        setGoogle(await fetchGoogleStatus());
      } catch {
        /* وضعیت گوگل اختیاری است */
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = norm(query);
    if (!q) return contacts;
    return contacts.filter((c) =>
      norm([c.name, c.position, c.org, c.mobile].filter(Boolean).join(" ")).includes(q),
    );
  }, [contacts, query]);

  const removeContact = async (c: Contact) => {
    if (!window.confirm(`«${c.name}» از دفترچه حذف شود؟\nسابقهٔ حضور او در جلسات قبلی حفظ می‌شود.`)) return;
    try {
      await deleteContact(c.id);
      toast.success("مخاطب حذف شد", { description: "سابقهٔ جلسات قبلی او حفظ شد" });
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const connectGoogle = async () => {
    try {
      const { url } = await googleConnectUrl(window.location.origin);
      window.location.href = url;
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const disconnectGoogle = async () => {
    try {
      await googleDisconnect();
      toast.success("اتصال گوگل قطع شد");
      setGoogle((await fetchGoogleStatus()));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="space-y-4">
      <AdminCard>
        <CardHeader
          title="دفترچهٔ مخاطبین"
          subtitle={`${toFa(contacts.length)} مخاطب — مشترک بین وب و موبایل`}
          action={
            <div className="flex flex-wrap gap-2">
              <AdminButton onClick={() => setImportOpen(true)}>
                <FileUp size={13} />
                ورود از فایل
              </AdminButton>
              <AdminButton tone="primary" onClick={() => setFormTarget({ mode: "create" })}>
                <Plus size={13} />
                مخاطب جدید
              </AdminButton>
            </div>
          }
        />

        {/* اتصال گوگل — شفاف: تا پیکربندی نشود فعال نمی‌شود */}
        <div className="border-b border-cborder px-4 py-3">
          {google === null ? (
            <p className="text-[12.5px] font-semibold text-cmuted">در حال بررسی وضعیت اتصال گوگل...</p>
          ) : !google.configured ? (
            <p className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12.5px] font-semibold leading-5 text-cmuted">
              <Cloud size={13} className="ml-1 inline align-[-2px]" aria-hidden />
              اتصال به مخاطبین گوگل پیکربندی نشده است — برای فعال‌سازی، GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET در سرور تنظیم شود
              و آدرس بازگشت «{typeof window !== "undefined" ? window.location.origin : ""}/api/contacts/google/callback» در کنسول گوگل ثبت شود.
              جایگزین فعال: ورود از فایل CSV/vCard.
            </p>
          ) : google.connected ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-csuccess/30 bg-csuccess/10 px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-csuccess">
                <Link2 size={14} aria-hidden />
                به گوگل متصل است — ورود مخاطبین یک‌باره با پیش‌نمایش از پنجرهٔ «ورود از فایل»
              </p>
              <AdminButton tone="danger" onClick={() => void disconnectGoogle()}>
                <Unlink size={13} />
                قطع اتصال
              </AdminButton>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
              <p className="text-[13px] font-semibold text-csoft">
                حساب گوگل متصل نیست — ورود یک‌باره فقط با رضایت و اقدام صریح شما انجام می‌شود (بدون همگام‌سازی دائمی).
              </p>
              <AdminButton tone="primary" onClick={() => void connectGoogle()}>
                <Cloud size={13} />
                اتصال به گوگل
              </AdminButton>
            </div>
          )}
        </div>

        <div className="space-y-3 px-4 py-3">
          <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی نام، سمت، سازمان یا شماره..."
              className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>

          {loading ? (
            <EmptyState icon={<BookUser size={20} />} title="در حال بارگذاری مخاطبین..." />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<BookUser size={20} />}
              title={contacts.length === 0 ? "دفترچه خالی است" : "مخاطبی یافت نشد"}
              hint={contacts.length === 0 ? "با «مخاطب جدید» یا «ورود از فایل» شروع کنید" : "عبارت جست‌وجو را تغییر دهید"}
            />
          ) : (
            <div className="slim-scroll max-h-[60vh] space-y-1.5 overflow-y-auto pl-1">
              {filtered.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-cborder bg-ccard px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-extrabold text-ctext">{c.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[12px] font-semibold text-cmuted">
                      {c.position && <span>{c.position}</span>}
                      {c.org && <span>{c.org}</span>}
                      {c.mobile && (
                        <span dir="ltr" className="num">
                          {c.mobile}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <AdminButton onClick={() => setFormTarget({ mode: "edit", contact: c })} title="ویرایش مخاطب">
                      <Pencil size={13} />
                      ویرایش
                    </AdminButton>
                    <AdminButton tone="danger" onClick={() => void removeContact(c)} title="حذف مخاطب">
                      <Trash2 size={13} />
                      حذف
                    </AdminButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </AdminCard>

      {formTarget && (
        <ContactFormDialog
          target={formTarget}
          onClose={() => setFormTarget(null)}
          onDone={() => {
            setFormTarget(null);
            void load();
          }}
        />
      )}

      {importOpen && (
        <ImportDialog
          google={google}
          onClose={() => setImportOpen(false)}
          onDone={() => {
            setImportOpen(false);
            void load();
          }}
        />
      )}
    </div>
  );
}
