"use client";

// پوسته گوشی: قاب مرکزی موبایل با پس‌زمینه محیطی (دسکتاپ) و تمام‌صفحه (موبایل)

export function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh w-full justify-center bg-cbg-deep lg:h-dvh lg:overflow-hidden">
      {/* پس‌زمینه محیطی روی نمایشگرهای بزرگ */}
      <div className="pointer-events-none fixed inset-0 hidden lg:block" aria-hidden>
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 50% at 20% 10%, rgba(47,125,246,.14), transparent 60%), radial-gradient(50% 40% at 85% 80%, rgba(37,99,235,.12), transparent 60%), radial-gradient(40% 40% at 70% 20%, rgba(124,58,237,.08), transparent 60%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.5]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(110,168,254,.16) 1px, transparent 1px)",
            backgroundSize: "26px 26px",
          }}
        />
      </div>

      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-cbg lg:my-6 lg:h-[calc(100dvh-48px)] lg:rounded-[2.2rem] lg:border lg:border-cborder lg:shadow-[0_40px_120px_-30px_rgba(2,10,30,.9)] lg:overflow-hidden">
        {children}
      </div>
    </div>
  );
}

/** پس‌زمینه تزئینی صفحه ورود (اشکال هندسی مثل طرح) */
export function LoginDecor() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(70% 45% at 50% 0%, rgba(47,125,246,.22), transparent 62%), radial-gradient(50% 35% at 90% 100%, rgba(47,125,246,.14), transparent 60%)",
        }}
      />
      {/* لوزی‌های مورب */}
      <div className="absolute -left-24 top-16 h-56 w-56 rotate-45 rounded-[2rem] border border-cprimary/10 bg-cprimary/5" />
      <div className="absolute -right-28 top-1/3 h-64 w-64 rotate-45 rounded-[2rem] border border-cprimary/10 bg-cprimary/[0.04]" />
      <div className="absolute -left-16 bottom-24 h-44 w-44 rotate-45 rounded-[1.6rem] border border-cprimary/10 bg-cprimary/[0.03]" />
      {/* شبکه نقطه‌ای */}
      <div
        className="absolute left-8 top-24 h-28 w-28 opacity-40"
        style={{
          backgroundImage: "radial-gradient(rgba(110,168,254,.5) 1px, transparent 1px)",
          backgroundSize: "12px 12px",
        }}
      />
      <div
        className="absolute right-8 bottom-40 h-28 w-28 opacity-30"
        style={{
          backgroundImage: "radial-gradient(rgba(110,168,254,.5) 1px, transparent 1px)",
          backgroundSize: "12px 12px",
        }}
      />
    </div>
  );
}
