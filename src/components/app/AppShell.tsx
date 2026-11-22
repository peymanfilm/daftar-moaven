"use client";

// پوسته اصلی اپلیکیشن: مدیریت ناوبری، صفحات، موتور یادآوری و تم
// (بدنهٔ ناوبری و لایه‌های تمام‌صفحه در MainApp / AppShellOverlays / app-shell-routing)

import { useEffect, useState } from "react";
import { useApp } from "@/lib/store";
import type { Tab } from "./BottomNav";
import { PhoneFrame } from "./PhoneFrame";
import { LoginScreen } from "./LoginScreen";
import { LoadingLogo } from "./LoadingLogo";
import { shouldEnterAdminPanel } from "@/lib/web-entry";
import { readPage } from "@/lib/url-route";
import { MainApp } from "./MainApp";
import { PAGE_TO_TAB, type Overlay } from "./app-shell-routing";

export function AppShell() {
  const hydrated = useApp((s) => s.hydrated);
  const loggedIn = useApp((s) => s.loggedIn);
  const me = useApp((s) => s.me);
  const seed = useApp((s) => s.seed);
  const [tab, setTab] = useState<Tab>(() => {
    // لینک مستقیم: /?page=assignments — روی سرور صفحهٔ خانه است و کلاینت از آدرس می‌خواند
    const page = readPage();
    return page ? PAGE_TO_TAB[page] : "home";
  });
  const [overlay, setOverlay] = useState<Overlay>(null);

  useEffect(() => {
    // هیدریشن دستی سازگار با SSR + تولید داده‌های امروز
    useApp.persist.rehydrate();
    seed();
  }, [seed]);

  // مدیر (دارندهٔ مجوز منو) در مرورگر دسکتاپ → پنل مدیریت.
  // در اپ اندروید و عرض‌های موبایل، همان پوستهٔ موبایل میزبان می‌ماند.
  useEffect(() => {
    if (loggedIn && shouldEnterAdminPanel(me)) {
      window.location.replace("/admin");
    }
  }, [loggedIn, me]);

  if (!hydrated) {
    // لودینگ با لوگوی برنامه — به‌جای نشانگر عمومی
    return (
      <PhoneFrame>
        <LoadingLogo />
      </PhoneFrame>
    );
  }

  if (!loggedIn) {
    return <LoginScreen />;
  }

  return <MainApp tab={tab} setTab={setTab} overlay={overlay} setOverlay={setOverlay} />;
}

export { newId } from "@/lib/store";
