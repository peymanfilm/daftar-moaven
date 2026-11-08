"use client";

// بخش‌های مشترک تکالیف: «مستندات» و «پیگیری‌ها»
//
// همان زیرساخت برای هر چهار نوع سند (مکاتبات/مصوبات/ابلاغیه/دستور شفاهی) استفاده
// می‌شود و هیچ سیستم موازی ساخته نشده است. کنترل دسترسی در سرور اعمال می‌شود؛
// اینجا فقط برای تجربهٔ بهتر، فرم‌های نوشتن بر اساس نقش پنهان می‌شوند.

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, FileText, Loader2, MessageSquarePlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import {
  addAttachment,
  addFollowUp,
  fetchAttachments,
  fetchFollowUps,
  removeAttachment,
  type ServerAttachment,
  type ServerFollowUp,
} from "@/lib/endpoints";
import { dateToKey, fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { JalaliDatePicker, Sheet } from "@/components/app/Pickers";

function faDate(ts: number): string {
  return fmtJDate(dateToKey(new Date(ts)));
}

// ---------------- مستندات ----------------

export function AttachmentsSection({
  assignmentId,
  canEdit,
}: {
  assignmentId: string;
  /** افزودن/حذف فقط برای دبیرخانه و مجری اصلی — سرور هم همین را اعمال می‌کند */
  canEdit: boolean;
}) {
  const [rows, setRows] = useState<ServerAttachment[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"link" | "reference">("reference");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [refNo, setRefNo] = useState("");

  const load = useCallback(async () => {
    try {
      setRows(await fetchAttachments(assignmentId));
    } catch (error) {
      toast.error(errorMessage(error));
      setRows([]);
    }
  }, [assignmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (title.trim().length < 2) {
      toast.error("عنوان مستند را وارد کنید");
      return;
    }
    if (kind === "link" && !/^https?:\/\//i.test(url.trim())) {
      toast.error("آدرس لینک باید با http یا https شروع شود");
      return;
    }
    setBusy(true);
    try {
      await addAttachment(assignmentId, {
        kind,
        title: title.trim(),
        ...(kind === "link" ? { url: url.trim() } : { refNo: refNo.trim() || undefined }),
      });
      setTitle("");
      setUrl("");
      setRefNo("");
      setOpen(false);
      await load();
      toast.success("مستند ثبت شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await removeAttachment(assignmentId, id);
      await load();
      toast.success("مستند حذف شد");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[14.5px] font-bold">
          <FileText size={15} className="text-cprimary" aria-hidden />
          مستندات و پیوست‌ها
          {rows && rows.length > 0 && (
            <span className="num rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-bold text-cprimary">
              {toFa(rows.length)}
            </span>
          )}
        </span>
        {canEdit && (
          <button
            onClick={() => setOpen(true)}
            className="flex min-h-[32px] items-center gap-1 rounded-lg border border-cborder bg-ccard2 px-2.5 py-1 text-[12.5px] font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary"
          >
            <Plus size={13} aria-hidden />
            افزودن
          </button>
        )}
      </div>

      {rows === null ? (
        <p className="py-1 text-[13px] text-cmuted">در حال بارگذاری…</p>
      ) : rows.length === 0 ? (
        <p className="py-1 text-[13px] text-cmuted">
          مستندی ثبت نشده است.{canEdit ? " می‌توانید لینک یا شمارهٔ سند را اضافه کنید." : ""}
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
              <div className="flex items-start gap-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold text-ctext">{r.title}</span>
                  <span className="mt-0.5 block text-[12px] text-cmuted">
                    {r.kind === "link" ? "لینک" : "ارجاع"}
                    {r.refNo ? ` · شمارهٔ ${r.refNo}` : ""}
                    {` · ${faDate(r.createdAt)}`}
                    {r.createdByName ? ` · ${r.createdByName}` : ""}
                  </span>
                </span>
                {r.kind === "link" && r.url && (
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cborder text-cmuted transition-colors hover:text-cprimary"
                    aria-label={`بازکردن لینک ${r.title}`}
                  >
                    <ExternalLink size={14} />
                  </a>
                )}
                {canEdit && (
                  <button
                    onClick={() => void remove(r.id)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cborder text-cmuted transition-colors hover:text-cdanger"
                    aria-label={`حذف مستند ${r.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              {r.note && <p className="mt-1 text-[12.5px] leading-5 text-cmuted">{r.note}</p>}
            </li>
          ))}
        </ul>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="افزودن مستند">
        <div className="space-y-3">
          <div className="flex gap-2" role="radiogroup" aria-label="نوع مستند">
            {(["reference", "link"] as const).map((k) => (
              <button
                key={k}
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={
                  "flex-1 rounded-xl border px-3 py-2 text-[14px] font-bold transition-colors " +
                  (kind === k
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-csoft")
                }
              >
                {k === "link" ? "لینک" : "ارجاع متنی"}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="att-title" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
              عنوان مستند
            </label>
            <input
              id="att-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
            />
          </div>

          {kind === "link" ? (
            <div>
              <label htmlFor="att-url" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                آدرس لینک
              </label>
              <input
                id="att-url"
                dir="ltr"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
                className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-left text-[14.5px] outline-none focus:border-cprimary/60"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="att-ref" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                شمارهٔ سند / بایگانی
              </label>
              <input
                id="att-ref"
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
              />
            </div>
          )}

          <button
            onClick={() => void submit()}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {busy && <Loader2 size={15} className="animate-spin" aria-hidden />}
            ثبت مستند
          </button>
        </div>
      </Sheet>
    </section>
  );
}

// ---------------- پیگیری‌ها ----------------

export function FollowUpsSection({
  assignmentId,
  canWrite,
}: {
  assignmentId: string;
  canWrite: boolean;
}) {
  const [rows, setRows] = useState<ServerFollowUp[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState<number | "">("");
  const [dueKey, setDueKey] = useState<string>("");
  const [pickDue, setPickDue] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await fetchFollowUps(assignmentId));
    } catch (error) {
      toast.error(errorMessage(error));
      setRows([]);
    }
  }, [assignmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (note.trim().length < 2) {
      toast.error("متن پیگیری را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await addFollowUp(assignmentId, {
        note: note.trim(),
        ...(progress === "" ? {} : { progress: Number(progress) }),
        ...(dueKey ? { dueDateKey: dueKey } : {}),
      });
      setNote("");
      setProgress("");
      setDueKey("");
      setOpen(false);
      await load();
      toast.success("پیگیری ثبت شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[14.5px] font-bold">
          <MessageSquarePlus size={15} className="text-cprimary" aria-hidden />
          پیگیری‌ها و توضیحات
          {rows && rows.length > 0 && (
            <span className="num rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-bold text-cprimary">
              {toFa(rows.length)}
            </span>
          )}
        </span>
        {canWrite && (
          <button
            onClick={() => setOpen(true)}
            className="flex min-h-[32px] items-center gap-1 rounded-lg border border-cborder bg-ccard2 px-2.5 py-1 text-[12.5px] font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary"
          >
            <Plus size={13} aria-hidden />
            ثبت پیگیری
          </button>
        )}
      </div>

      {rows === null ? (
        <p className="py-1 text-[13px] text-cmuted">در حال بارگذاری…</p>
      ) : rows.length === 0 ? (
        <p className="py-1 text-[13px] text-cmuted">هنوز پیگیری‌ای ثبت نشده است.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((f) => (
            <li key={f.id} className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
              <p className="text-[14px] leading-6 text-ctext">{f.note}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-cmuted">
                <span className="num">{faDate(f.createdAt)}</span>
                {f.createdByName && <span>· {f.createdByName}</span>}
                {f.progress !== null && <span className="num">· پیشرفت ٪{toFa(f.progress)}</span>}
                {f.dueDateKey && <span className="num">· پیگیری بعدی {fmtJDate(f.dueDateKey)}</span>}
              </p>
            </li>
          ))}
        </ol>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="ثبت پیگیری">
        <div className="space-y-3">
          <div>
            <label htmlFor="fu-note" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
              متن پیگیری
            </label>
            <textarea
              id="fu-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none focus:border-cprimary/60"
            />
          </div>

          <div>
            <label htmlFor="fu-progress" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
              درصد پیشرفت (اختیاری)
            </label>
            <select
              id="fu-progress"
              value={progress}
              onChange={(e) => setProgress(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
            >
              <option value="">بدون تغییر</option>
              {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((p) => (
                <option key={p} value={p}>
                  ٪{p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-[13.5px] font-bold text-csoft">موعد پیگیری بعدی (اختیاری)</span>
            <button
              onClick={() => setPickDue(true)}
              className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14.5px]"
            >
              <span className="text-cmuted">تاریخ</span>
              <span className="num font-bold">{dueKey ? fmtJDate(dueKey) : "انتخاب کنید"}</span>
            </button>
          </div>

          <button
            onClick={() => void submit()}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {busy && <Loader2 size={15} className="animate-spin" aria-hidden />}
            ثبت
          </button>
        </div>
      </Sheet>

      <JalaliDatePicker
        open={pickDue}
        onClose={() => setPickDue(false)}
        value={dueKey}
        onChange={(k) => {
          setDueKey(k);
          setPickDue(false);
        }}
      />
    </section>
  );
}
