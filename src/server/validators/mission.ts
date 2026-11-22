// ---------------- ماموریت‌ها ----------------

import { z } from "zod";
import { dateKey, minute } from "./common";

export const stopInput = z.object({
  kind: z.enum(["flight", "train", "car", "meeting", "visit", "rest", "checkin"]),
  title: z.string().min(1, "عنوان را وارد کنید"),
  location: z.string().min(1).optional(),
  date: dateKey,
  startMin: minute,
  endMin: minute.optional(),
  note: z.string().max(500).optional(),
  sort: z.number().int().min(0).default(0),
});

const missionShape = {
  title: z.string().min(2, "عنوان ماموریت را وارد کنید"),
  destination: z.string().min(2, "مقصد را وارد کنید"),
  startDate: dateKey,
  endDate: dateKey,
  note: z.string(),
  companions: z.array(z.string()).optional(),
  contactFrom: minute.optional(),
  contactTo: minute.optional(),
};

export const createMissionSchema = z
  .object({ ...missionShape, stops: z.array(stopInput).optional() })
  .refine((m) => m.endDate >= m.startDate, {
    message: "تاریخ پایان نمی‌تواند پیش از شروع باشد",
    path: ["endDate"],
  });

/** ویرایش جزئی ماموریت — شامل بستن/بازکردن */
export const updateMissionSchema = z
  .object({ ...missionShape, stops: z.array(stopInput).optional(), isClosed: z.boolean() })
  .partial();

/** فیلترهای فهرست ماموریت‌ها */
export const missionListQuerySchema = z.object({
  includeClosed: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
});

export type CreateMissionInput = z.infer<typeof createMissionSchema>;
export type UpdateMissionInput = z.infer<typeof updateMissionSchema>;
