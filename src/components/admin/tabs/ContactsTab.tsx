"use client";

// تب دفترچهٔ مخاطبین سازمانی — افزودن، ویرایش، حذف، جست‌وجو، ورود گروهی
// (CSV/vCard با پیش‌نمایش و انتخاب) و اتصال اختیاری به گوگل (فقط با پیکربندی سرور)
//
// مخاطبین مشترک وب و موبایل‌اند؛ حذف مخاطب سابقهٔ جلسات قبلی را نمی‌شکند.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookUser,
  Check,
  Cloud,
  FileUp,
  Link2,
  Pencil,
  Plus,
  Search,
  Smartphone,
  Trash2,
  Unlink,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createContact,
  deleteContact,
  fetchContacts,
  fetchGoogleStatus,
  googleConnectUrl,
  googleDisconnect,
  googlePreview,
  updateContact,
  type ContactInput,
  type GoogleStatus,
  type ImportPreviewItem,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Contact } from "@/lib/types";
import { toFa } from "@/lib/format";
import { norm } from "@/lib/persian";
import { isContactPickerSupported, parseContactsFile, pickDeviceContacts } from "@/lib/contact-import";
import {
  AdminButton,
  AdminCard,
  AdminDialog,
  AdminInput,
  AdminTextarea,
  CardHeader,
  EmptyState,
  Field,
} from "../ui";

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

// ---------------- فرم مخاطب ----------------

function ContactFormDialog({
  target,
  onClose,
  onDone,
}: {
  target: { mode: "create" } | { mode: "edit"; contact: Contact };
  onClose: () => void;
  onDone: () => void;
}) {
  const isEdit = target.mode === "edit";
  const [name, setName] = useState(isEdit ? target.contact.name : "");
  const [mobile, setMobile] = useState(isEdit ? (target.contact.mobile ?? "") : "");
  const [position, setPosition] = useState(isEdit ? (target.contact.position ?? "") : "");
  const [org, setOrg] = useState(isEdit ? (target.contact.org ?? "") : "");
  const [notes, setNotes] = useState(isEdit ? (target.contact.notes ?? "") : "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (name.trim().length === 0) {
      toast.error("نام مخاطب الزامی است");
      return;
    }
    setBusy(true);
    try {
      const input: ContactInput = {
        name: name.trim(),
        mobile: mobile.trim() || null,
        position: position.trim() || null,
        org: org.trim() || null,
        notes: notes.trim() || null,
      };
      if (isEdit) await updateContact(target.contact.id, input);
      else await createContact(input);
      toast.success(isEdit ? "مخاطب ویرایش شد" : "مخاطب ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const addFromDevice = async () => {
    if (!isContactPickerSupported()) {
      toast.error("مرورگر فعلی دسترسی به مخاطبین گوشی را پشتیبانی نمی‌کند", {
        description: "این قابلیت فقط در Chrome اندروید و برخی مرورگرهای موبایل موجود است",
      });
      return;
    }
    try {
      const picked = await pickDeviceContacts();
      if (!picked || picked.length === 0) {
        toast.info("مخاطبی انتخاب نشد");
        return;
      }
      // اولین مخاطب انتخاب‌شده در فرم قرار می‌گیرد
      const first = picked[0];
      setName(first.name);
      setMobile(first.mobile ?? "");
      if (picked.length > 1) {
        toast.info(`${toFa(picked.length - 1)} مخاطب دیگر انتخاب شد — برای ورود گروهی از «ورود از فایل» یا انتخاب دوباره استفاده کنید`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "دسترسی به مخاطبین گوشی انجام نشد");
    }
  };

  return (
    <AdminDialog open onClose={onClose} title={isEdit ? "ویرایش مخاطب" : "مخاطب جدید"} subtitle="دفترچهٔ سازمانی — مشترک وب و موبایل">
      <div className="space-y-3">
        {isContactPickerSupported() && !isEdit && (
          <AdminButton onClick={() => void addFromDevice()}>
            <Smartphone size={13} />
            انتخاب از مخاطبین گوشی
          </AdminButton>
        )}
        <Field label="نام و نام خانوادگی *">
          <AdminInput value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: علی محمدی" />
        </Field>
        <Field label="شمارهٔ موبایل (برای ارسال پیامک)">
          <AdminInput
            dir="ltr"
            className="num text-left"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="09xxxxxxxxx"
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="سمت">
            <AdminInput value={position} onChange={(e) => setPosition(e.target.value)} placeholder="مثال: رئیس اداره" />
          </Field>
          <Field label="سازمان / معاونت">
            <AdminInput value={org} onChange={(e) => setOrg(e.target.value)} placeholder="مثال: فرمانداری" />
          </Field>
        </div>
        <Field label="توضیحات (اختیاری)">
          <AdminTextarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          <Check size={14} />
          ذخیره
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

// ---------------- ورود گروهی (CSV/vCard/گوگل) ----------------

function ImportDialog({
  google,
  onClose,
  onDone,
}: {
  google: GoogleStatus | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreviewItem[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const items = parseContactsFile(file.name, text);
      if (items.length === 0) {
        toast.error("هیچ مخاطبی از فایل خوانده نشد — قالب CSV یا vCard را بررسی کنید");
        return;
      }
      setFileName(file.name);
      const res = await fetch("/api/contacts/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mode: "preview", items }),
      }).then((r) => r.json() as Promise<{ ok: boolean; data?: { items: ImportPreviewItem[] }; error?: string }>);
      if (!res.ok || !res.data) throw new Error(res.error ?? "پیش‌نمایش ناموفق بود");
      setPreview(res.data.items);
      setSelected(new Set(res.data.items.map((_, i) => i)));
      toast.success(`${toFa(res.data.items.length)} مخاطب از فایل خوانده شد`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const importFromGoogle = async () => {
    setBusy(true);
    try {
      const res = await googlePreview();
      if (res.items.length === 0) {
        toast.info("مخاطبی در حساب گوگل یافت نشد");
        return;
      }
      const pres = await fetch("/api/contacts/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mode: "preview", items: res.items }),
      }).then((r) => r.json() as Promise<{ ok: boolean; data?: { items: ImportPreviewItem[] }; error?: string }>);
      if (!pres.ok || !pres.data) throw new Error(pres.error ?? "پیش‌نمایش ناموفق بود");
      setFileName("مخاطبین گوگل");
      setPreview(pres.data.items);
      setSelected(new Set(pres.data.items.map((_, i) => i)));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const items = preview.map((p, i) => ({ ...p, selected: selected.has(i) }));
      const res = await fetch("/api/contacts/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mode: "commit", items, skipDuplicates }),
      }).then((r) => r.json() as Promise<{ ok: boolean; data?: { created: number; updated: number; skipped: number }; error?: string }>);
      if (!res.ok || !res.data) throw new Error(res.error ?? "ثبت نهایی ناموفق بود");
      toast.success(
        `ورود کامل شد: ${toFa(res.data.created)} جدید، ${toFa(res.data.updated)} به‌روزرسانی، ${toFa(res.data.skipped)} رد‌شده`,
      );
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (i: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <AdminDialog open wide onClose={onClose} title="ورود گروهی مخاطبین" subtitle={fileName || "CSV / vCard / گوگل"}>
      <div className="space-y-3">
        {!preview ? (
          <>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-cborder bg-ccard2/60 px-4 py-8 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <FileUp size={22} aria-hidden />
              <span className="text-[14px] font-extrabold">انتخاب فایل CSV یا vCard (vcf.)</span>
              <span className="text-[12px] font-semibold text-cmuted">
                ستون‌های نام، موبایل، سمت و سازمان به‌صورت خودکار تشخیص داده می‌شوند — پیش‌نمایش قبل از ثبت
              </span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.vcf,text/csv,text/vcard"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = "";
              }}
            />
            {google?.configured && google.connected && (
              <AdminButton tone="primary" busy={busy} onClick={() => void importFromGoogle()} className="w-full justify-center">
                <Cloud size={14} />
                خواندن از مخاطبین گوگل (ورود یک‌باره)
              </AdminButton>
            )}
            {google && !google.configured && (
              <p className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12.5px] font-semibold text-cmuted">
                <Cloud size={13} className="ml-1 inline align-[-2px]" aria-hidden />
                ورود از گوگل نیازمند پیکربندی سرور است (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) — تا آن زمان از فایل CSV/vCard استفاده کنید.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="num text-[13px] font-extrabold">
                {toFa(preview.length)} مخاطب خوانده شد — {toFa(selected.size)} انتخاب‌شده
                {preview.some((p) => p.duplicateOf) && (
                  <span className="mr-2 rounded-full bg-cwarn/10 px-2 py-0.5 text-[11px] font-bold text-cwarn">
                    تکراری‌ها مشخص شده‌اند
                  </span>
                )}
              </p>
              <div className="flex gap-1.5">
                <AdminButton
                  onClick={() => setSelected(new Set(preview.map((_, i) => i)))}
                  title="انتخاب همه"
                >
                  <Check size={12} />
                  همه
                </AdminButton>
                <AdminButton onClick={() => setSelected(new Set())} title="لغو انتخاب">
                  <X size={12} />
                  هیچ
                </AdminButton>
              </div>
            </div>

            <div className="slim-scroll max-h-72 space-y-1.5 overflow-y-auto pl-1">
              {preview.map((p, i) => (
                <label
                  key={i}
                  className={
                    "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[13px] font-bold transition-colors " +
                    (selected.has(i) ? "border-cprimary/50 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-csoft")
                  }
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selected.has(i)}
                      onChange={() => toggle(i)}
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                    <span className="truncate">{p.name}</span>
                    {p.position && <span className="truncate text-[11px] font-semibold text-cmuted">{p.position}</span>}
                    {p.org && <span className="truncate text-[11px] font-semibold text-cmuted">{p.org}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {p.mobile && <span dir="ltr" className="num text-[11px] text-cmuted">{p.mobile}</span>}
                    {p.duplicateOf && (
                      <span className="rounded-full bg-cwarn/10 px-2 py-0.5 text-[10.5px] font-bold text-cwarn">
                        تکراری ({p.duplicateOf})
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </div>

            <label className="flex items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13px] font-bold">
              <span>مخاطبین تکراری رد شوند (بدون جایگزینی اطلاعات)</span>
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
            </label>
            {!skipDuplicates && (
              <p className="rounded-lg border border-cwarn/40 bg-cwarn/10 px-3 py-2 text-[12px] font-bold text-cwarn">
                با برداشتن این گزینه، اطلاعات مخاطب موجود با دادهٔ فایل جایگزین می‌شود.
              </p>
            )}
          </>
        )}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        {preview && (
          <AdminButton tone="primary" busy={busy} disabled={selected.size === 0} onClick={() => void commit()}>
            <Check size={14} />
            ثبت <span className="num">{toFa(selected.size)}</span> مخاطب انتخاب‌شده
          </AdminButton>
        )}
      </div>
    </AdminDialog>
  );
}
