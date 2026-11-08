"use client";

// مستندات و پیگیری‌های تکلیف — نمای پنل مدیریت (دسکتاپ)
// همان API موبایل را مصرف می‌کند؛ کنترل دسترسی در سرور اعمال می‌شود.

import { useCallback, useEffect, useState } from "react";
import { FileText, Loader2, MessageSquarePlus, Plus, Trash2 } from "lucide-react";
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
import { AdminButton, AdminInput } from "../ui";

function faDate(ts: number): string {
  return fmtJDate(dateToKey(new Date(ts)));
}

export function AdminAssignmentExtras({ assignmentId }: { assignmentId: string }) {
  const [attachments, setAttachments] = useState<ServerAttachment[] | null>(null);
  const [followUps, setFollowUps] = useState<ServerFollowUp[] | null>(null);
  const [busy, setBusy] = useState(false);

  // فرم مستند
  const [kind, setKind] = useState<"link" | "reference">("reference");
  const [title, setTitle] = useState("");
  const [ref, setRef] = useState("");

  // فرم پیگیری
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      const [a, f] = await Promise.all([fetchAttachments(assignmentId), fetchFollowUps(assignmentId)]);
      setAttachments(a);
      setFollowUps(f);
    } catch (error) {
      toast.error(errorMessage(error));
      setAttachments([]);
      setFollowUps([]);
    }
  }, [assignmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitAttachment = async () => {
    if (title.trim().length < 2) {
      toast.error("عنوان مستند را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await addAttachment(assignmentId, {
        kind,
        title: title.trim(),
        ...(kind === "link" ? { url: ref.trim() } : { refNo: ref.trim() || undefined }),
      });
      setTitle("");
      setRef("");
      await load();
      toast.success("مستند ثبت شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const submitFollowUp = async () => {
    if (note.trim().length < 2) {
      toast.error("متن پیگیری را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await addFollowUp(assignmentId, { note: note.trim() });
      setNote("");
      await load();
      toast.success("پیگیری ثبت شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
      {/* مستندات */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-4">
        <p className="flex items-center gap-2 text-[14px] font-extrabold">
          <FileText size={15} className="text-cprimary" />
          مستندات و پیوست‌ها
          {attachments && attachments.length > 0 && (
            <span className="num rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-bold text-cprimary">
              {toFa(attachments.length)}
            </span>
          )}
        </p>

        {attachments === null ? (
          <p className="mt-2 text-[13px] text-cmuted">در حال بارگذاری…</p>
        ) : attachments.length === 0 ? (
          <p className="mt-2 text-[13px] text-cmuted">مستندی ثبت نشده است.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {attachments.map((r) => (
              <li key={r.id} className="flex items-start gap-2 rounded-xl border border-cborder bg-ccard px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-bold">{r.title}</span>
                  <span className="mt-0.5 block text-[12px] text-cmuted">
                    {r.kind === "link" ? r.url : r.refNo || "ارجاع متنی"} · {faDate(r.createdAt)}
                    {r.createdByName ? ` · ${r.createdByName}` : ""}
                  </span>
                </span>
                <button
                  onClick={() => void removeAttachment(assignmentId, r.id).then(load).catch(() => toast.error("حذف ناموفق بود"))}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cborder text-cmuted hover:text-cdanger"
                  aria-label={`حذف مستند ${r.title}`}
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 space-y-2 rounded-xl border border-cborder bg-ccard px-3 py-3">
          <div className="flex gap-2">
            {(["reference", "link"] as const).map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                aria-pressed={kind === k}
                className={
                  "rounded-lg border px-2.5 py-1 text-[13px] font-bold transition-colors " +
                  (kind === k ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder text-csoft")
                }
              >
                {k === "link" ? "لینک" : "ارجاع متنی"}
              </button>
            ))}
          </div>
          <AdminInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان مستند"
            aria-label="عنوان مستند"
          />
          <AdminInput
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder={kind === "link" ? "https://" : "شمارهٔ سند / بایگانی"}
            dir={kind === "link" ? "ltr" : undefined}
            aria-label={kind === "link" ? "آدرس لینک" : "شمارهٔ سند"}
          />
          <AdminButton onClick={() => void submitAttachment()} disabled={busy} className="w-full justify-center">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            افزودن مستند
          </AdminButton>
        </div>
      </section>

      {/* پیگیری‌ها */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-4">
        <p className="flex items-center gap-2 text-[14px] font-extrabold">
          <MessageSquarePlus size={15} className="text-cprimary" />
          پیگیری‌ها و توضیحات
          {followUps && followUps.length > 0 && (
            <span className="num rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-bold text-cprimary">
              {toFa(followUps.length)}
            </span>
          )}
        </p>

        {followUps === null ? (
          <p className="mt-2 text-[13px] text-cmuted">در حال بارگذاری…</p>
        ) : followUps.length === 0 ? (
          <p className="mt-2 text-[13px] text-cmuted">هنوز پیگیری‌ای ثبت نشده است.</p>
        ) : (
          <ol className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
            {followUps.map((f) => (
              <li key={f.id} className="rounded-xl border border-cborder bg-ccard px-3 py-2">
                <p className="text-[13.5px] leading-6 text-csoft">{f.note}</p>
                <p className="mt-0.5 flex flex-wrap gap-x-2 text-[12px] text-cmuted">
                  <span className="num">{faDate(f.createdAt)}</span>
                  {f.createdByName && <span>· {f.createdByName}</span>}
                  {f.progress !== null && <span className="num">· پیشرفت ٪{toFa(f.progress)}</span>}
                </p>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-3 space-y-2 rounded-xl border border-cborder bg-ccard px-3 py-3">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="متن پیگیری…"
            aria-label="متن پیگیری"
            className="min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] leading-6 outline-none focus:border-cprimary/60"
          />
          <AdminButton onClick={() => void submitFollowUp()} disabled={busy} className="w-full justify-center">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            ثبت پیگیری
          </AdminButton>
        </div>
      </section>
    </div>
  );
}
