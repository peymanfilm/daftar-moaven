// متادیتای فید فعالیت‌های چرخهٔ تکلیف — از DashboardTab جدا شده (طرح تقسیم، ردیف ۸)
import {
  Archive,
  BellRing,
  CheckCircle2,
  ClipboardList,
  Gavel,
  Hourglass,
  Link2,
  RotateCcw,
  TrendingUp,
  UserCheck,
  XCircle,
} from "lucide-react";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
/** برچسب فارسی رخدادهای چرخهٔ تکلیف — هم‌خانواده با AssignmentAction */
export const ACTION_LABEL: Record<string, string> = {
  created: "ثبت و ابلاغ",
  progress: "ثبت پیشرفت",
  request_ext: "درخواست تمدید",
  approve_ext: "تایید تمدید",
  reject_ext: "رد درخواست تمدید",
  submit_closure: "اعلام پایان کار",
  approve_closure: "تایید و بایگانی",
  reject_closure: "رد اختتام",
  terminate: "خاتمهٔ مستقیم",
  reopen: "بازگشایی تکلیف",
  reminder: "تذکر ارسال شد",
  mission_link: "تغییر پیوند ماموریت",
  reassign: "ارجاع مجدد",
};

export const ACTION_ICON: Record<string, React.ElementType> = {
  created: ClipboardList,
  progress: TrendingUp,
  request_ext: Hourglass,
  approve_ext: CheckCircle2,
  reject_ext: XCircle,
  submit_closure: Gavel,
  approve_closure: Archive,
  reject_closure: XCircle,
  terminate: Archive,
  reopen: RotateCcw,
  reminder: BellRing,
  mission_link: Link2,
  reassign: UserCheck,
};

/** رنگ معنایی هر رخداد برای آیکن تُنال */
export const ACTION_TONE: Record<string, string> = {
  created: "var(--primary)",
  progress: "var(--success)",
  request_ext: "var(--warn)",
  approve_ext: "var(--success)",
  reject_ext: "var(--danger)",
  submit_closure: "var(--cyan)",
  approve_closure: "var(--success)",
  reject_closure: "var(--danger)",
  terminate: "var(--warn)",
  reopen: "var(--warn)",
  reminder: "var(--danger)",
  mission_link: "var(--indigo)",
  reassign: "var(--cyan)",
};

/** زمان نسبی کوتاه برای فید فعالیت‌ها */
export function timeAgo(ms: number, nowMs: number): string {
  const s = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (s < 60) return "همین حالا";
  const m = Math.floor(s / 60);
  if (m < 60) return `${toFa(m)} دقیقه پیش`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${toFa(h)} ساعت پیش`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${toFa(d)} روز پیش`;
  return fmtJDate(new Date(ms).toISOString().slice(0, 10));
}

