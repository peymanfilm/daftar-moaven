// اتصال واحد Prisma به PostgreSQL — فقط سمت سرور (Route Handlers / Server Actions)
// در نسخهٔ اندروید (خروجی استاتیک) این ماژول هرگز import نمی‌شود.

import { PrismaClient } from "@prisma/client";

// در حالت توسعه، HMR باعث ساخته‌شدن چند نمونه می‌شود؛ روی globalThis کش می‌کنیم.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
