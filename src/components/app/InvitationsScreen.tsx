"use client";

// صفحه ۵: کارتابل دعوت‌نامه‌ها و جلسات پیشنهادی (RSVP + تایید نیابتی)

import { useMemo, useState } from "react";
import {
  Bell,
  Menu,
  Check,
  X,
  Clock3,
  UserRound,
  Users,
  FileText,
  ShieldCheck,
  CalendarDays,
  MapPin,
  CheckCircle2,
  XCircle,
  SendHorizonal,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import type { Invitation } from "@/lib/types";
import { fmtJFull } from "@/lib/jalali";
import { fmtTime, fmtDuration, fmtStamp, toFa } from "@/lib/format";
import { AltTimeSheet } from "./Pickers";
import { Switch } from "./CreateMeetingScreen";

const CARD_ICONS = [Users, FileText, UserRound];

export function InvitationsScreen() {
  const invitations = useApp((s) => s.invitations);
  const respond = useApp((s) => s.respondInvitation);
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const [altFor, setAltFor] = useState<string | null>(null);

  const sorted = useMemo(() => [...invitations].sort((a, b) => b.receivedAt - a.receivedAt), [invitations]);

  const act = (inv: Invitation, action: "accepted" | "rejected" | "rescheduled") => {
    if (action === "accepted") {
      respond(inv.id, "accepted");
      toast.success("دعوت‌نامه تایید شد", {
        description: settings.proxyApproval
          ? "به‌عنوان تایید از طرف رئیس ثبت و به تقویم اضافه شد."
          : "به تقویم معاونت اضافه شد.",
      });
    } else if (action === "rejected") {
      respond(inv.id, "rejected");
      toast.info("دعوت‌نامه رد شد", { description: "پیام رد به فرستنده ارسال شد." });
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* هدر */}
      <header className="relative flex items-center justify-between border-b border-cborder px-4 py-3.5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16" style={{ background: "radial-gradient(50% 100% at 50% 0%, var(--header-glow), transparent)" }} />
        <button className="flex h-10 w-10 items-center justify-center rounded-xl text-csoft transition-colors hover:text-cprimary" aria-label="منو">
          <Menu size={20} />
        </button>
        <h1 className="text-[15px] font-extrabold">کارتابل دعوت‌نامه‌ها</h1>
        <button className="relative flex h-10 w-10 items-center justify-center rounded-xl text-csoft transition-colors hover:text-cprimary" aria-label="اعلان‌ها">
          <Bell size={20} />
          <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full border-2 border-cbg bg-cdanger" />
        </button>
      </header>

      <div className="slim-scroll flex-1 space-y-3 overflow-y-auto px-4 pb-28 pt-3">
        {sorted.map((inv, idx) => {
          const Icon = CARD_ICONS[idx % CARD_ICONS.length];
          const isPending = inv.status === "pending";
          return (
            <article key={inv.id} className="glass-card px-4 py-4">
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full border border-cprimary/35 bg-cprimary-soft px-2.5 py-1 text-[9.5px] font-bold text-cprimary">
                  {inv.senderLabel}
                </span>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary text-white shadow-[0_10px_24px_-8px_rgba(47,125,246,.7)]">
                  <Icon size={20} />
                </span>
              </div>

              <h3 className="mt-2 text-[14px] font-extrabold">{inv.title}</h3>

              <div className="mt-2 space-y-1.5 text-[11px] text-csoft">
                <div className="flex items-center gap-2">
                  <UserRound size={13} className="text-cmuted" />
                  پیشنهاد دهنده: <b className="font-bold">{inv.proposerName}</b>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarDays size={13} className="text-cmuted" />
                  <span className="num">
                    پیشنهاد شده: {fmtJFull(inv.dateKey)}، ساعت {fmtTime(inv.start)} تا {fmtTime(inv.end)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin size={13} className="text-cmuted" />
                  {inv.location} — <span className="num">{fmtDuration(inv.end - inv.start)}</span>
                </div>
                <div className="num pt-0.5 text-[9.5px] text-cmuted">دریافت: {fmtStamp(inv.receivedAt)}</div>
              </div>

              {isPending ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button
                    onClick={() => act(inv, "accepted")}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-csuccess py-2.5 text-[11.5px] font-extrabold text-white shadow-[0_8px_20px_-8px_rgba(34,197,94,.7)] transition-transform active:scale-95"
                  >
                    <Check size={15} strokeWidth={3} />
                    تایید جلسه
                  </button>
                  <button
                    onClick={() => act(inv, "rejected")}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-cdanger py-2.5 text-[11.5px] font-extrabold text-white shadow-[0_8px_20px_-8px_rgba(240,71,71,.6)] transition-transform active:scale-95"
                  >
                    <X size={15} strokeWidth={3} />
                    رد
                  </button>
                  <button
                    onClick={() => setAltFor(inv.id)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-cprimary/50 bg-cprimary-soft py-2.5 text-[11.5px] font-extrabold text-cprimary transition-transform active:scale-95"
                  >
                    <Clock3 size={14} />
                    ساعت دیگر
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5">
                  <span className="flex items-center gap-1.5 text-[11.5px] font-bold">
                    {inv.status === "accepted" ? (
                      <>
                        <CheckCircle2 size={15} className="text-csuccess" />
                        <span className="text-csuccess">تایید شد و به تقویم اضافه شد</span>
                      </>
                    ) : inv.status === "rescheduled" ? (
                      <>
                        <SendHorizonal size={14} className="-scale-x-100 text-cprimary" />
                        <span className="text-cprimary">ساعت جایگزین پیشنهاد شد و منتظر پاسخ فرستنده است</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={15} className="text-cdanger" />
                        <span className="text-cdanger">رد شد</span>
                      </>
                    )}
                  </span>
                  {inv.proposedAlt && (
                    <span className="num text-[10px] text-cmuted">
                      پیشنهاد: {fmtTime(inv.proposedAlt.start)}
                    </span>
                  )}
                </div>
              )}
            </article>
          );
        })}

        {sorted.length === 0 && (
          <div className="glass-card mt-10 flex flex-col items-center gap-2 px-4 py-10 text-center">
            <Users size={30} className="text-cmuted" />
            <p className="text-[13px] font-bold">دعوت‌نامه‌ای وجود ندارد</p>
            <p className="text-[11px] text-cmuted">دعوت‌نامه‌های مدیران اینجا نمایش داده می‌شود.</p>
          </div>
        )}

        {/* تایید نیابتی */}
        <article className="glass-card mt-1 flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-csuccess/15 text-csuccess">
              <ShieldCheck size={20} />
            </span>
            <div>
              <h4 className="text-[12.5px] font-extrabold">تایید از طرف رئیس توسط مسئول دفتر</h4>
              <p className="mt-1 max-w-[230px] text-[10px] leading-4 text-cmuted">
                در صورت فعال بودن، تایید دعوت‌نامه‌ها توسط شما به‌عنوان تایید رسمی رئیس ثبت می‌شود.
              </p>
            </div>
          </div>
          <Switch
            checked={settings.proxyApproval}
            onChange={(v) => {
              updateSettings({ proxyApproval: v });
              toast.success(v ? "تایید نیابتی فعال شد" : "تایید نیابتی غیرفعال شد");
            }}
          />
        </article>

        <p className="num px-2 pt-1 text-center text-[10px] text-cmuted">
          {toFa(sorted.filter((i) => i.status === "pending").length)} دعوت‌نامه در انتظار پاسخ
        </p>
      </div>

      <AltTimeSheet
        open={altFor !== null}
        onClose={() => setAltFor(null)}
        onSubmit={(dateKey, start) => {
          if (!altFor) return;
          respond(altFor, "rescheduled", { dateKey, start });
          setAltFor(null);
          toast.success("پیشنهاد ساعت جایگزین ارسال شد");
        }}
      />
    </div>
  );
}
