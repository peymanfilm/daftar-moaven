"use client";

// ورود گروهی مخاطبین (CSV/vCard/گوگل) — جدایش از ContactsTab (فقط جابجایی کد)
import { useRef, useState } from "react";
import { Check, Cloud, FileUp, X } from "lucide-react";
import { toast } from "sonner";
import { googlePreview, type GoogleStatus, type ImportPreviewItem } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { parseContactsFile } from "@/lib/contact-import";
import { AdminButton, AdminDialog } from "../ui";

export function ImportDialog({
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
