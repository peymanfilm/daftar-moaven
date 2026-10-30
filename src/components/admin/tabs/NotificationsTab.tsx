"use client";

// تب اعلان‌ها — مرکز اعلان‌های پنل (جدید/سوابق) + ارسال اعلان سراسری
//
// هم‌راستا با «مرکز اعلان‌ها»ی اپ موبایل: تفکیک جدید/سوابق، علامت‌گذاری
// خوانده‌شده، «خواندن همه» و ارسال اعلان برای کاربران (فقط رئیس/مسئول دفتر).

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  CircleX,
  Clock,
  Clock3,
  FileText,
  Plus,
  RefreshCw,
  Send,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { fetchNotifs, markAllNotifsRead, markNotifsRead } from "@/lib/endpoints";
import { createNotif } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Notif, NotifKind } from "@/lib/types";
import { fmtStamp, toFa } from "@/lib/format";
import {
  AdminButton,
  AdminCard,
  AdminDialog,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  Badge,
  CardHeader,
  EmptyState,
  Field,
} from "../ui";

const KIND_META: Record<NotifKind, { icon: React.ElementType; color: string; bg: string; label: string }> = {
  reminder: { icon: Clock, color: "var(--primary)", bg: "color-mix(in srgb, var(--primary) 16%, transparent)", label: "یادآور" },
  moved: { icon: CalendarDays, color: "var(--warn)", bg: "color-mix(in srgb, var(--warn) 16%, transparent)", label: "جابه‌جایی" },
  invite: { icon: UserPlus, color: "var(--success)", bg: "color-mix(in srgb, var(--success) 16%, transparent)", label: "دعوت" },
  accepted: { icon: CheckCircle2, color: "var(--success)", bg: "color-mix(in srgb, var(--success) 16%, transparent)", label: "پذیرش" },
  rejected: { icon: CircleX, color: "var(--danger)", bg: "color-mix(in srgb, var(--danger) 16%, transparent)", label: "رد" },
  cancel: { icon: BellRing, color: "var(--indigo)", bg: "color-mix(in srgb, var(--indigo) 16%, transparent)", label: "لغو" },
  info: { icon: FileText, color: "var(--cyan)", bg: "color-mix(in srgb, var(--cyan) 16%, transparent)", label: "اطلاعیه" },
};

const KIND_ORDER: NotifKind[] = ["info", "reminder", "invite", "moved", "cancel", "accepted", "rejected"];

export function NotificationsTab() {
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"new" | "history">("new");
  const [composeOpen, setComposeOpen] = useState(false);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      setNotifs(await fetchNotifs());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const { news, history } = useMemo(
    () => ({
      news: notifs.filter((n) => !n.read),
      history: notifs.filter((n) => n.read),
    }),
    [notifs],
  );
  const list = tab === "new" ? news : history;

  const markOne = async (n: Notif) => {
    if (n.read) return;
    try {
      await markNotifsRead([n.id]);
      setNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const markAll = async () => {
    setBusy(true);
    try {
      await markAllNotifsRead();
      setNotifs((prev) => prev.map((x) => ({ ...x, read: true })));
      toast.success("همهٔ اعلان‌ها خوانده شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <AdminCard>
        <CardHeader
          title="مرکز اعلان‌ها"
          subtitle={`${toFa(news.length)} اعلان خوانده‌نشده از ${toFa(notifs.length)} اعلان`}
          action={
            <div className="flex gap-2">
              <AdminButton onClick={() => void load()} busy={loading}>
                <RefreshCw size={14} />
                بازخوانی
              </AdminButton>
              <AdminButton tone="primary" onClick={() => setComposeOpen(true)}>
                <Plus size={14} />
                اعلان جدید
              </AdminButton>
            </div>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3">
          <div className="flex rounded-xl border border-cborder bg-ccard2 p-1">
            <button
              type="button"
              onClick={() => setTab("new")}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-bold transition-colors ${
                tab === "new" ? "bg-cprimary text-white" : "text-cmuted hover:text-ctext"
              }`}
            >
              اعلان‌های جدید
              {news.length > 0 && (
                <span
                  className={`num rounded-full px-1.5 text-[9.5px] font-extrabold ${
                    tab === "new" ? "bg-white/25 text-white" : "bg-cdanger/15 text-cdanger"
                  }`}
                >
                  {toFa(news.length)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-bold transition-colors ${
                tab === "history" ? "bg-cprimary text-white" : "text-cmuted hover:text-ctext"
              }`}
            >
              <Clock3 size={14} />
              سوابق اعلان‌ها
            </button>
          </div>
          {tab === "new" && news.length > 0 && (
            <button
              type="button"
              onClick={() => void markAll()}
              disabled={busy}
              className="flex items-center gap-1 text-[11px] font-bold text-cprimary transition-opacity hover:opacity-80 disabled:opacity-50"
            >
              <CheckCheck size={14} />
              خواندن همه
            </button>
          )}
        </div>

        {loading ? (
          <EmptyState icon={<Bell size={20} />} title="در حال بارگذاری اعلان‌ها..." />
        ) : list.length === 0 ? (
          <EmptyState
            icon={<Bell size={20} />}
            title={tab === "new" ? "اعلان جدیدی ندارید" : "سابقه‌ای ثبت نشده است"}
            hint={
              tab === "new"
                ? "هشدارهای جلسات و تغییرات اینجا نمایش داده می‌شود."
                : "اعلان‌های خوانده‌شده به سوابق منتقل می‌شوند."
            }
          />
        ) : (
          <div className="space-y-2.5 p-4">
            {list.map((n) => {
              const meta = KIND_META[n.kind];
              const Icon = meta.icon;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void markOne(n)}
                  className="relative block w-full overflow-hidden rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3.5 text-right transition-colors hover:border-cprimary/40"
                >
                  <span className="absolute inset-y-0 left-0 w-1" style={{ background: meta.color }} aria-hidden />
                  <div className="flex items-start gap-3">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                      style={{ background: meta.bg, color: meta.color }}
                    >
                      <Icon size={19} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-[13px] font-extrabold">{n.title}</h3>
                        <Badge tone={tab === "new" ? "primary" : "neutral"}>{meta.label}</Badge>
                      </div>
                      <p className="mt-1 text-[11.5px] leading-5 text-cmuted">{n.body}</p>
                      <p className="num mt-1.5 text-[10px] text-cmuted/80">{fmtStamp(n.at)}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </AdminCard>

      {composeOpen && (
        <ComposeNotifDialog
          onClose={() => setComposeOpen(false)}
          onDone={() => {
            setComposeOpen(false);
            void load(true);
          }}
        />
      )}
    </div>
  );
}

function ComposeNotifDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [kind, setKind] = useState<NotifKind>("info");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (title.trim().length < 2) {
      toast.error("عنوان اعلان را وارد کنید");
      return;
    }
    if (body.trim().length < 2) {
      toast.error("متن اعلان را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await createNotif({ kind, title: title.trim(), body: body.trim() });
      toast.success("اعلان ارسال شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="اعلان جدید" subtitle="اعلان برای همهٔ کاربران سامانه ارسال می‌شود">
      <div className="space-y-3">
        <Field label="نوع اعلان">
          <AdminSelect value={kind} onChange={(e) => setKind(e.target.value as NotifKind)}>
            {KIND_ORDER.map((k) => (
              <option key={k} value={k}>
                {KIND_META[k].label}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label="عنوان">
          <AdminInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: جلسهٔ فوق‌العادهٔ معاونت"
          />
        </Field>
        <Field label="متن اعلان">
          <AdminTextarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="شرح کوتاه اعلان..."
          />
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          <Send size={14} />
          ارسال اعلان
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
