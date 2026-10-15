"use client";

// پوسته گوشی: قاب مرکزی موبایل با پس‌زمینه محیطی (دسکتاپ) و تمام‌صفحه (موبایل)

export function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh w-full justify-center bg-cbg-deep lg:h-dvh lg:overflow-hidden">
      {/* پس‌زمینه محیطی روی نمایشگرهای بزرگ — تخت (بدون گرادیان): رنگ تخت + شبکه نقطه‌ای SVG */}
      <div className="pointer-events-none fixed inset-0 hidden lg:block" aria-hidden>
        <div className="absolute inset-0 bg-cprimary/[0.04]" />
        <div
          className="absolute inset-0 opacity-[0.5]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 26 26'%3E%3Ccircle cx='1' cy='1' r='1' fill='%236ea8fe' fill-opacity='0.16'/%3E%3C/svg%3E\")",
            backgroundSize: "26px 26px",
          }}
        />
      </div>

      {/* قاب گوشی: سایهٔ bezel فقط روی دسکتاپ (خارج از viewport اپ — ماکاپ گوشی) */}
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-cbg lg:my-6 lg:h-[calc(100dvh-48px)] lg:rounded-[2.2rem] lg:border lg:border-cborder lg:shadow-[0_40px_120px_-30px_rgba(2,10,30,.9)] lg:overflow-hidden">
        {children}
      </div>
    </div>
  );
}

/** پس‌زمینه تزئینی صفحه ورود (اشکال هندسی تخت مثل طرح — بدون گرادیان) */
export function LoginDecor() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute inset-x-0 top-0 h-64 bg-cprimary/[0.07]" />
      {/* لوزی‌های مورب */}
      <div className="absolute -left-24 top-16 h-56 w-56 rotate-45 rounded-[2rem] border border-cprimary/10 bg-cprimary/5" />
      <div className="absolute -right-28 top-1/3 h-64 w-64 rotate-45 rounded-[2rem] border border-cprimary/10 bg-cprimary/[0.04]" />
      <div className="absolute -left-16 bottom-24 h-44 w-44 rotate-45 rounded-[1.6rem] border border-cprimary/10 bg-cprimary/[0.03]" />
      {/* شبکه نقطه‌ای — SVG تخت (بدون گرادیان) */}
      <div
        className="absolute left-8 top-24 h-28 w-28 opacity-40"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Ccircle cx='1' cy='1' r='1' fill='%236ea8fe' fill-opacity='0.5'/%3E%3C/svg%3E\")",
          backgroundSize: "12px 12px",
        }}
      />
      <div
        className="absolute right-8 bottom-40 h-28 w-28 opacity-30"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Ccircle cx='1' cy='1' r='1' fill='%236ea8fe' fill-opacity='0.5'/%3E%3C/svg%3E\")",
          backgroundSize: "12px 12px",
        }}
      />
    </div>
  );
}
