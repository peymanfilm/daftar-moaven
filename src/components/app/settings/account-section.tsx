"use client";

// بخش «حساب»: دسترسی‌ها + وضعیت سرور + خروج — از SettingsScreen جدا شده (تقسیم مکانیکی)
// JSX عیناً از فایل اصلی منتقل شده؛ وضعیت و رویدادها در SettingsScreen باقی است.

import type { Dispatch, SetStateAction } from "react";
import { LogOut, RefreshCw, Server, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { SYNC_TIMEOUT } from "@/lib/constants";
import { Group, Row, SectionLabel } from "./parts";

export function SettingsAccount({
  lastSyncAt,
  syncNow,
  spin,
  setSpin,
  logout,
  openMyAccess,
}: {
  lastSyncAt: number;
  syncNow: () => void;
  spin: boolean;
  setSpin: Dispatch<SetStateAction<boolean>>;
  logout: () => void;
  openMyAccess: () => Promise<void>;
}) {
  return (
    <>
      <SectionLabel>دسترسی‌ها</SectionLabel>
      <Group>
        <Row
          icon={ShieldCheck}
          tone="var(--primary)"
          title="دسترسی‌های من"
          sub="نقش فعال، مجوزهای مؤثر و دامنهٔ هر مجوز — خروجی مستقیم سرور"
          onClick={() => void openMyAccess()}
        />
      </Group>

      <SectionLabel>حساب و همگام‌سازی</SectionLabel>
      <Group>
        <Row
          icon={Server}
          tone="var(--success)"
          title="وضعیت سرور سازمان"
          sub={
            <>
              <span className="flex items-center gap-1.5 font-bold text-csuccess">
                <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-csuccess" aria-hidden />
                متصل و همگام‌سازی لحظه‌ای
              </span>
              <span className="num mt-0.5 block">
                آخرین همگام‌سازی: {new Date(lastSyncAt || Date.now()).toLocaleTimeString("fa-IR")}
              </span>
            </>
          }
          action={
            <button
              onClick={() => {
                setSpin(true);
                setTimeout(() => {
                  syncNow();
                  setSpin(false);
                  toast.success("همگام‌سازی با سرور سازمان انجام شد");
                }, SYNC_TIMEOUT);
              }}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
              aria-label="همگام‌سازی"
            >
              <RefreshCw size={15} className={spin ? "animate-spin" : ""} aria-hidden />
            </button>
          }
        />
        <Row
          icon={LogOut}
          tone=""
          danger
          title="خروج از حساب کاربری"
          sub="پایان نشست فعلی"
          onClick={() => {
            logout();
            toast.info("از حساب خارج شدید");
          }}
        />
      </Group>

      <p className="pt-3 text-center text-[11.5px] leading-5 text-cmuted">
        نسخه ۱.۴.۰ — سامانه کارساز معاونت
        <br />
        همگام با تقویم سازمانی و سرور داخلی
      </p>
    </>
  );
}
