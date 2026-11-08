"use client";

// ردیف قابل کشیدن با دست — کارساز
// لمس: اسکرول افقی طبیعی مرورگر (با مومنتوم) | ماوس: درگ با Pointer Event
// بعد از درگ، کلیک ناخواسته روی چیپ‌ها خنثی می‌شود و چیپ انتخاب‌شده خودکار وسط ردیف می‌آید.

import { useEffect, useRef } from "react";

export function ScrollRow({
  className,
  children,
  activeKey,
}: {
  className: string;
  children: React.ReactNode;
  activeKey?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let down = false;
    let startX = 0;
    let startScroll = 0;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return; // لمس: اسکرول بومی
      down = true;
      dragged.current = false;
      startX = e.clientX;
      startScroll = el.scrollLeft;
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) {
        dragged.current = true;
        el.scrollLeft = startScroll - dx; // در RTL هم جهت درست است
      }
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      if (dragged.current) setTimeout(() => (dragged.current = false), 60);
    };

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
    };
  }, []);

  // آوردن خودکار چیپ فعال به میانهٔ ردیف (مثلاً بعد از انتخاب تاریخ از تقویم)
  useEffect(() => {
    const el = ref.current;
    if (!el || activeKey === undefined) return;
    const target = el.querySelector<HTMLElement>('[data-active="true"]');
    if (!target) return;
    const row = el.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    const delta = t.left + t.width / 2 - (row.left + row.width / 2);
    if (Math.abs(delta) > 10) el.scrollTo({ left: el.scrollLeft + delta, behavior: "smooth" });
  }, [activeKey]);

  return (
    <div
      ref={ref}
      className={className + " no-scrollbar cursor-grab select-none active:cursor-grabbing"}
      onClickCapture={(e) => {
        if (dragged.current) {
          e.preventDefault();
          e.stopPropagation();
          dragged.current = false;
        }
      }}
    >
      {children}
    </div>
  );
}
