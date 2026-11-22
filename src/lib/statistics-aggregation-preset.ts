// الگوی آمادهٔ گزارش — از statistics-aggregation جدا شده

/**
 * الگوی آمادهٔ «انجمن علمی» — نقطهٔ شروع سریع برای مدیرکل.
 *
 * هدف: کاربر بدون درگیر شدن با تعریف ساختار، همان مثال رایج را یک‌کلیک
 * بسازد. سایر موضوعات آزادند و به انجمن/کشور محدود نمی‌شوند.
 */
export const SCIENTIFIC_ASSOCIATION_PRESET = {
  title: "انجمن‌های علمی",
  unitLabel: "انجمن",
  attributes: [
    {
      name: "وضعیت فعالیت",
      values: [
        { label: "فعال", children: [] as string[] },
        { label: "غیرفعال", children: [] as string[] },
      ],
    },
    {
      name: "محل استقرار",
      values: [
        { label: "داخل ایران", children: [] as string[] },
        { label: "خارج از ایران", children: ["افغانستان", "عراق", "پاکستان"] },
      ],
    },
  ],
};
