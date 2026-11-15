"use client";

// لوگوی برنامه به‌عنوان نشانگر بارگذاری — به‌جای چرخندهٔ عمومی
// تصویر لوگو با تنفس ملایم پالس می‌زند (کلاس loading-logo-pulse در globals.css)؛
// طراحی تخت، بدون سایه و گرادیان — هم‌تراز با قواعد طراحی پروژه.

export function LoadingLogo({
  size = 84,
  label = "در حال بارگذاری کارساز…",
}: {
  /** اندازهٔ لوگو به پیکسل */
  size?: number;
  /** متن زیر لوگو — خالی برای نمایش بدون متن */
  label?: string;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-cbg">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icon.svg"
        alt=""
        width={size}
        height={size}
        className="loading-logo-pulse"
        style={{ borderRadius: "24%" }}
        aria-hidden
      />
      {label && <p className="text-[14px] font-bold text-cmuted">{label}</p>}
    </div>
  );
}
