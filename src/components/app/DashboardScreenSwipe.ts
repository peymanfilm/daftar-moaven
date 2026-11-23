// منطق کشیدن افقی برای تعویض روز در صفحهٔ رویدادها — از DashboardScreen جدا شده
// به‌صورت مکانیکی (فقط جابجایی کد): state، refها، اثر همگام‌سازی و کنش‌های pointer
// همین‌جا هستند؛ خروجی هوک با همان نام‌های محلی قبلی در DashboardScreen استفاده می‌شود.

import { useCallback, useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import { addDaysKey } from "@/lib/jalali";

export const ANIM_DURATION = 280;
export const ANIM_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
const SWIPE_THRESHOLD = 50;

export function useDaySwipe({
  selectedDate,
  setSelectedDate,
  setEnterFx,
  contentRef,
}: {
  selectedDate: string;
  setSelectedDate: Dispatch<SetStateAction<string>>;
  setEnterFx: Dispatch<SetStateAction<boolean>>;
  contentRef: RefObject<HTMLDivElement | null>;
}) {
  // Swipe state — راست = روز بعد، چپ = روز قبل (هم‌راستا با چیدمان RTL روزها)
  const [dragOffset, setDragOffset] = useState(0);
  const [previewDate, setPreviewDate] = useState<string | null>(null);
  const [previewOffset, setPreviewOffset] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const dragOffsetRef = useRef(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const selectedDateRef = useRef(selectedDate);

  // ref فقط در اثر به‌روز می‌شود — نوشتن در حین رندر ممنوع است
  useEffect(() => {
    selectedDateRef.current = selectedDate;
  }, [selectedDate]);

  const navigate = useCallback(
    (dir: "next" | "prev", fromOffset = 0) => {
      if (isAnimating) return;
      const target = addDaysKey(selectedDateRef.current, dir === "next" ? 1 : -1);
      const w = contentRef.current?.offsetWidth ?? 360;

      // لایهٔ جدید از همان سمتِ حرکت انگشت وارد می‌شود:
      //  راست (بعد) → روز بعد از لبهٔ چپ می‌آید؛ چپ (قبل) → روز قبل از لبهٔ راست
      setIsAnimating(true);
      setPreviewDate(target);
      setPreviewOffset(dir === "next" ? fromOffset - w : fromOffset + w);

      // دو فریم صبر — تا موقعیت اولیهٔ پیش‌نمایش paint شود و انیمیشن لغزش دیده شود
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setDragOffset(dir === "next" ? w : -w);
          setPreviewOffset(0);
        });
      });

      window.setTimeout(() => {
        // تعویض روز با کشیدن انگشت: بدون انیمیشن ورود اضافه (لغزش خودش انیمیشن است)
        setEnterFx(false);
        setSelectedDate(target);
        setPreviewDate(null);
        setPreviewOffset(0);
        setDragOffset(0);
        setIsAnimating(false);
      }, ANIM_DURATION);
    },
    [isAnimating, contentRef, setEnterFx, setSelectedDate],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button")) return;
      if (isAnimating) return;

      swipeStartRef.current = { x: e.clientX, y: e.clientY };
      dragOffsetRef.current = 0;
    },
    [isAnimating],
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current) return;

    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;

    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
      swipeStartRef.current = null;
      return;
    }

    const abs = Math.abs(dx);
    const resistance = abs > 120 ? 120 + (abs - 120) * 0.3 : abs;
    const v = Math.sign(dx) * resistance;

    dragOffsetRef.current = v;
    setDragOffset(v);
  }, []);

  const handlePointerUp = useCallback(() => {
    if (!swipeStartRef.current) return;
    swipeStartRef.current = null;

    const dx = dragOffsetRef.current;

    if (Math.abs(dx) < SWIPE_THRESHOLD) {
      setDragOffset(0);
      return;
    }

    // جهت RTL: کشیدن به راست = روز بعد، کشیدن به چپ = روز قبل
    // (روزهای بعدی در چیدمان شمسی سمت چپ‌اند؛ هم‌راستا با نوار هفته)
    navigate(dx > 0 ? "next" : "prev", dx);
  }, [navigate]);

  const handlePointerCancel = useCallback(() => {
    swipeStartRef.current = null;
    setDragOffset(0);
  }, []);

  return {
    dragOffset,
    previewDate,
    previewOffset,
    isAnimating,
    selectedDateRef,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
  };
}
