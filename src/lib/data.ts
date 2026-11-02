// داده‌های افراد — جایگزین دادهٔ هاردکد؛ از وضعیت سرور-محور می‌خواند
//
// `personById` در خارج از کامپوننت‌های ري‌اکت (کوئری/ابزارهای اشتراکی) استفاده
// می‌شود، پس یک تابع ساده بر پایهٔ useApp.getState() است؛ در کامپوننت‌ها برای
// واکنش‌پذیری از هوک‌های `@/hooks/use-people` استفاده کنید.

import { useApp } from "@/lib/store";
import type { Person } from "@/lib/types";

/** فهرست افراد فعلی (غیرواکنشی — فقط در ابزارها/کوئری‌ها) */
export function getPeople(): Person[] {
  return useApp.getState().people;
}

/** جست‌وجوی فرد با شناسه؛ در نبود، نام قابل‌نمایش از خود شناسه ساخته می‌شود */
export function personById(id: string): Person {
  const found = getPeople().find((p) => p.id === id);
  if (found) return found;
  return {
    id,
    name: id || "—",
    role: "",
    color: "#64748b",
    kind: "expert",
  };
}
