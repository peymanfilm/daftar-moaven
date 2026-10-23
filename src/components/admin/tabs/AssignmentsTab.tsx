"use client";

// تب مدیریت تکالیف و مصوبات — فهرست کامل، فیلتر وضعیت/اهمیت، ویرایش و تمام
// اقدام‌های چرخهٔ کارتابل (پیشرفت، تمدید، اختتام، تذکر، خاتمه و بازگشایی).
//
// پنل مستقیماً با همان API سرور موبایل کار می‌کند تا نگاشت UI و کنترل دسترسی
// هم‌روند بماند.

import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  BellRing,
  CalendarClock,
  ClipboardList,
  Flag,
  Hourglass,
  Info,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  createAssignment,
  fetchAllAssignments,
  fetchAllMissions,
  fetchAllUsers,
  recordAssignmentProgress,
  reopenAssignment,
  requestAssignmentExtension,
  resolveAssignmentClosure,
  resolveAssignmentExtension,
  sendAssignmentReminder,
  submitAssignmentClosure,
  terminateAssignment,
  updateAssignment,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { ASSIGNMENT_STATUS_LABEL, DOC_TYPE_LABEL, IMPORTANCE_LABEL, type Assignment, type AssignmentStatus, type Importance, type DocType } from "@/lib/types";
import { DOC_FIELD } from "@/lib/constants";
import type { ServerUser } from "@/lib/endpoints";
import type { Mission } from "@/lib/types";
import { fmtTime, minToClock, toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { addDaysKey, dateToKey, fmtJDate } from "@/lib/jalali";
import { deadlineInfo, minutesToDeadline } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";

import {
  AdminButton,
  AdminCard,
  AdminDialog,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  Badge,
  CardHeader,
  EmptyState,
  Field,
  inputClass,
  AdminPagination,
  TableWrap,
  Td,
  Th,
} from "../ui";

type StatusFilter = "" | AssignmentStatus;
type ImportanceFilter = "" | Importance;

type ActionKind =
  | "progress"
  | "ext"
  | "ext-decide"
  | "closure-submit"
  | "closure-decide"
  | "reminder"
  | "terminate"
  | "reopen";

const STATUS_TONE: Record<AssignmentStatus, "primary" | "warn" | "success" | "neutral"> = {
  active: "primary",
  awaiting_ext: "warn",
  awaiting_closure: "warn",
  archived: "neutral",
};

export function AssignmentsTab() {
  const [rows, setRows] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [importance, setImportance] = useState<ImportanceFilter>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Assignment | null>(null);
  const [menuTarget, setMenuTarget] = useState<Assignment | null>(null);
  const [action, setAction] = useState<{ a: Assignment; kind: ActionKind } | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;
  const now = useNow(30_000);

  const reload = async () => {
    try {
      setRows(await fetchAllAssignments());
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const [rs, us, ms] = await Promise.all([fetchAllAssignments(), fetchAllUsers(), fetchAllMissions()]);
        setRows(rs);
        setUsers(us);
        setMissions(ms);
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((a) => {
      if (status && a.status !== status) return false;
      if (importance && a.importance !== importance) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.letterNo.toLowerCase().includes(q) ||
        (a.docContext ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, query, status, importance]);

  useEffect(() => {
    setPage(1);
  }, [query, status, importance]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const overdueCount = rows.filter(
    (a) => a.status !== "archived" && minutesToDeadline(a, new Date(now)) < 0,
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminCard>
        <CardHeader
          title="تکالیف و مصوبات"
          subtitle={`${toFa(rows.length)} مورد ثبت‌شده — ${toFa(overdueCount)} تأخیردار`}
          action={
            <AdminButton tone="primary" onClick={() => setCreateOpen(true)}>
              <Plus size={13} />
              تکلیف جدید
            </AdminButton>
          }
        />

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی موضوع، شماره یا زمینه..."
              className="w-full bg-transparent text-[12px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>
          <AdminSelect
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="max-w-[190px]"
          >
            <option value="">همهٔ وضعیت‌ها</option>
            {(Object.keys(ASSIGNMENT_STATUS_LABEL) as AssignmentStatus[]).map((s) => (
              <option key={s} value={s}>
                {ASSIGNMENT_STATUS_LABEL[s]}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect
            value={importance}
            onChange={(e) => setImportance(e.target.value as ImportanceFilter)}
            className="max-w-[170px]"
          >
            <option value="">همهٔ اهمیت‌ها</option>
            {(Object.keys(IMPORTANCE_LABEL) as Importance[]).map((i) => (
              <option key={i} value={i}>
                {IMPORTANCE_LABEL[i]}
              </option>
            ))}
          </AdminSelect>
        </div>

        {loading ? (
          <EmptyState icon={<ClipboardList size={20} />} title="در حال بارگذاری تکالیف..." />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<ClipboardList size={20} />} title="تکلیفی یافت نشد" />
        ) : (
          <>
          <TableWrap>
            <thead>
              <tr>
                <Th>موضوع</Th>
                <Th>نوع سند</Th>
                <Th>شماره</Th>
                <Th>اهمیت</Th>
                <Th>مهلت</Th>
                <Th>پیشرفت</Th>
                <Th>وضعیت</Th>
                <Th>عملیات</Th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((a) => {
                const dl = deadlineInfo(a, new Date(now));
                return (
                  <tr key={a.id}>
                    <Td className="max-w-[260px]">
                      <span className="block truncate font-bold">{a.title}</span>
                    </Td>
                    <Td className="text-csoft">{DOC_TYPE_LABEL[a.docType]}</Td>
                    <Td>
                      <span dir="ltr" className="num block text-left text-[11.5px] text-csoft">
                        {a.letterNo}
                      </span>
                    </Td>
                    <Td>
                      <Badge
                        tone={a.importance === "critical" ? "danger" : a.importance === "urgent" ? "warn" : "neutral"}
                      >
                        {IMPORTANCE_LABEL[a.importance]}
                      </Badge>
                    </Td>
                    <Td>
                      <span className="num block text-[11.5px] text-csoft">{fmtJDate(a.deadlineDateKey)}</span>
                      {a.status !== "archived" && (
                        <span
                          className={
                            "num text-[10px] font-bold " +
                            (dl.tone === "late"
                              ? "text-cdanger"
                              : dl.tone === "soon"
                                ? "text-cwarn"
                                : "text-csuccess")
                          }
                        >
                          {dl.text}
                        </span>
                      )}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ccard2">
                          <div
                            className="h-full rounded-full bg-cprimary"
                            style={{ width: `${a.progress}%` }}
                          />
                        </div>
                        <span className="num text-[11px] text-csoft">{toFa(a.progress)}٪</span>
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[a.status]}>{ASSIGNMENT_STATUS_LABEL[a.status]}</Badge>
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5">
                        <AdminButton
                          tone="ghost"
                          className="px-2 py-1 text-[11px]"
                          onClick={() => setEditTarget(a)}
                        >
                          <Pencil size={13} />
                          ویرایش
                        </AdminButton>
                        <button
                          type="button"
                          onClick={() => setMenuTarget(menuTarget?.id === a.id ? null : a)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                          aria-label="اقدام‌های تکلیف"
                        >
                          <MoreHorizontal size={14} />
                        </button>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
          <AdminPagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </>)}

      </AdminCard>

      {createOpen && (
        <CreateAssignmentDialog
          users={users}
          missions={missions}
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
            void (async () => {
              try {
                setRows(await fetchAllAssignments());
              } catch (error) {
                toast.error(errorMessage(error));
              }
            })();
          }}
        />
      )}

      {menuTarget && (
        <ActionsMenuDialog
          a={menuTarget}
          onClose={() => setMenuTarget(null)}
          onPick={(kind) => {
            setMenuTarget(null);
            setAction({ a: menuTarget, kind });
          }}
        />
      )}

      {action && (
        <AssignmentActionDialog
          action={action}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null);
            void reload();
          }}
        />
      )}

      {editTarget && (
        <EditAssignmentDialog
          a={editTarget}
          users={users}
          missions={missions}
          onClose={() => setEditTarget(null)}
          onDone={() => {
            setEditTarget(null);
            void reload();
          }}
        />
      )}

      <p className="flex items-center gap-1.5 px-1 text-[11px] text-cmuted">
        <Info size={13} />
        ویرایش و اقدام‌های چرخهٔ کارتابل (پیشرفت، تمدید، اختتام، تذکر، خاتمه) از همین صفحه قابل انجام است؛ نمای تفصیلی کاربران در اپلیکیشن موبایل است.
      </p>
    </div>
  );
}

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function CreateAssignmentDialog({
  users,
  missions,
  onClose,
  onDone,
}: {
  users: ServerUser[];
  missions: Mission[];
  onClose: () => void;
  onDone: () => void;
}) {
  const todayKey = dateToKey(new Date());
  const [docType, setDocType] = useState<DocType>("note");
  const [letterNo, setLetterNo] = useState("—");
  const [docContext, setDocContext] = useState("");
  const [orderTime, setOrderTime] = useState("10:00");
  const [regDate, setRegDate] = useState(todayKey);
  const [title, setTitle] = useState("");
  const [mainDgId, setMainDgId] = useState(users[0]?.id ?? "");
  const [importance, setImportance] = useState<Importance>("normal");
  const [deadlineDate, setDeadlineDate] = useState(todayKey);
  const [deadlineTime, setDeadlineTime] = useState("12:00");
  const [expectedAction, setExpectedAction] = useState("");
  const [missionId, setMissionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);

  const field = DOC_FIELD[docType];

  const submit = async () => {
    if (!title.trim()) {
      toast.error("موضوع تکلیف را وارد کنید");
      return;
    }
    if (!mainDgId) {
      toast.error("مجری را انتخاب کنید");
      return;
    }
    if (!expectedAction.trim()) {
      toast.error("شرح اقدام مورد انتظار را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await createAssignment({
        docType,
        letterNo: (field.hasNum ? letterNo.trim() : "") || "—",
        regDate,
        title: title.trim(),
        mainDgId,
        cc: [],
        importance,
        deadlineDate,
        deadlineMin: toMinutes(deadlineTime),
        expectedAction: expectedAction.trim(),
        missionId: missionId || null,
        ...(docContext.trim() ? { docContext: docContext.trim() } : {}),
        ...(docType === "verbal" ? { orderMin: toMinutes(orderTime) } : {}),
      });
      toast.success("تکلیف ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="تکلیف جدید">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="نوع سند">
            <AdminSelect
              value={docType}
              onChange={(e) => {
                setDocType(e.target.value as DocType);
                setLetterNo("—");
                setDocContext("");
              }}
            >
              {Object.entries(DOC_TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
          <Field label="اهمیت">
            <AdminSelect value={importance} onChange={(e) => setImportance(e.target.value as Importance)}>
              {Object.entries(IMPORTANCE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        {field.hasNum && (
          <Field label={field.numLabel}>
            <AdminInput
              value={letterNo}
              onChange={(e) => setLetterNo(e.target.value)}
              placeholder={field.numPlaceholder}
              dir="ltr"
            />
          </Field>
        )}
        {field.ctxLabel && (
          <Field label={field.ctxLabel}>
            <AdminInput
              value={docContext}
              onChange={(e) => setDocContext(e.target.value)}
              placeholder={field.ctxPlaceholder}
            />
          </Field>
        )}
        <Field label="موضوع">
          <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={field.dateLabel} hint={field.hint}>
            <button type="button" className={inputClass} onClick={() => setPickRegDate(true)}>
              <span className="num">{fmtJDate(regDate)}</span>
            </button>
          </Field>
          <Field label="مجری">
            <AdminSelect value={mainDgId} onChange={(e) => setMainDgId(e.target.value)}>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        {docType === "verbal" && (
          <Field label="ساعت دستور" hint="لحظهٔ اعلام شفاهی دستور توسط رئیس">
            <AdminInput type="time" value={orderTime} onChange={(e) => setOrderTime(e.target.value)} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="مهلت (تاریخ)">
            <button type="button" className={inputClass} onClick={() => setPickDeadlineDate(true)}>
              <span className="num">{fmtJDate(deadlineDate)}</span>
            </button>
          </Field>
          <Field label="مهلت (ساعت)">
            <AdminInput type="time" value={deadlineTime} onChange={(e) => setDeadlineTime(e.target.value)} />
          </Field>
        </div>
        <Field label="ماموریت مرتبط (اختیاری)">
          <AdminSelect value={missionId} onChange={(e) => setMissionId(e.target.value)}>
            <option value="">—</option>
            {missions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label="شرح اقدام مورد انتظار">
          <AdminInput value={expectedAction} onChange={(e) => setExpectedAction(e.target.value)} />
        </Field>
      </div>
      <JalaliDatePicker open={pickRegDate} onClose={() => setPickRegDate(false)} value={regDate} onChange={setRegDate} />
      <JalaliDatePicker open={pickDeadlineDate} onClose={() => setPickDeadlineDate(false)} value={deadlineDate} onChange={setDeadlineDate} />
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          ثبت تکلیف
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

type RowActionItem = {
  kind: ActionKind;
  label: string;
  hint?: string;
  danger?: boolean;
  icon: React.ReactNode;
};

const ACTION_ICONS: Record<ActionKind, React.ReactNode> = {
  progress: <TrendingUp size={15} />,
  ext: <CalendarClock size={15} />,
  "ext-decide": <Hourglass size={15} />,
  "closure-submit": <Flag size={15} />,
  "closure-decide": <Flag size={15} />,
  reminder: <BellRing size={15} />,
  terminate: <Archive size={15} />,
  reopen: <RotateCcw size={15} />,
};

/** اقدام‌های قابل انجام برای هر وضعیت — هم‌خوان با قواعد نقش در سرور */
function actionsFor(a: Assignment): RowActionItem[] {
  const items: RowActionItem[] = [];
  if (a.status !== "archived") {
    items.push({
      kind: "progress",
      label: "ثبت پیشرفت",
      hint: "درصد پیشرفت و خلاصهٔ آخرین اقدام",
      icon: ACTION_ICONS.progress,
    });
  }
  if (a.status === "active") {
    items.push({
      kind: "ext",
      label: "درخواست تمدید مهلت",
      hint: "مهلت جدید و دلیل",
      icon: ACTION_ICONS.ext,
    });
  }
  if (a.status === "awaiting_ext" && a.extRequest) {
    items.push({
      kind: "ext-decide",
      label: "تصمیم دربارهٔ تمدید",
      hint: "بررسی درخواست مدیرکل",
      icon: ACTION_ICONS["ext-decide"],
    });
  }
  if (a.status === "active" && a.progress >= 100) {
    items.push({
      kind: "closure-submit",
      label: "اعلام پایان اقدام",
      hint: "ارسال به مسئول دفتر برای تایید اختتام",
      icon: ACTION_ICONS["closure-submit"],
    });
  }
  if (a.status === "awaiting_closure") {
    items.push({
      kind: "closure-decide",
      label: "تصمیم دربارهٔ اختتام",
      hint: "تایید و بایگانی یا رد با ثبت نقص",
      icon: ACTION_ICONS["closure-decide"],
    });
  }
  if (a.status !== "archived") {
    items.push({
      kind: "reminder",
      label: "ارسال تذکر پیگیری",
      hint: "یادآوری به مدیرکل مجری",
      icon: ACTION_ICONS.reminder,
    });
  }
  if (a.status === "archived") {
    items.push({
      kind: "reopen",
      label: "بازگشایی تکلیف",
      hint: "بازگشت به چرخهٔ اقدام",
      icon: ACTION_ICONS.reopen,
    });
  }
  if (a.status !== "archived") {
    items.push({
      kind: "terminate",
      label: "تایید نهایی و خاتمهٔ مستقیم",
      hint: "خروج از گردش بدون چرخه",
      danger: true,
      icon: ACTION_ICONS.terminate,
    });
  }
  return items;
}

function ActionsMenuDialog({
  a,
  onClose,
  onPick,
}: {
  a: Assignment;
  onClose: () => void;
  onPick: (kind: ActionKind) => void;
}) {
  const items = actionsFor(a);
  return (
    <AdminDialog open onClose={onClose} title="اقدام‌های تکلیف" subtitle={a.title}>
      <div className="space-y-2">
        {items.length === 0 ? (
          <EmptyState icon={<Info size={20} />} title="اقدامی برای این وضعیت وجود ندارد" />
        ) : (
          items.map((it) => (
            <button
              key={it.kind}
              type="button"
              onClick={() => onPick(it.kind)}
              className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
                it.danger
                  ? "border-cdanger/40 bg-cdanger/10 text-cdanger hover:bg-cdanger/15"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/50"
              }`}
            >
              <span className="shrink-0">{it.icon}</span>
              <span className="min-w-0">
                <span className="block text-[12px] font-bold">{it.label}</span>
                {it.hint && <span className="mt-0.5 block text-[10.5px] text-cmuted">{it.hint}</span>}
              </span>
            </button>
          ))
        )}
      </div>
    </AdminDialog>
  );
}

function EditAssignmentDialog({
  a,
  users,
  missions,
  onClose,
  onDone,
}: {
  a: Assignment;
  users: ServerUser[];
  missions: Mission[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [docType, setDocType] = useState<DocType>(a.docType);
  const [letterNo, setLetterNo] = useState(a.letterNo);
  const [docContext, setDocContext] = useState(a.docContext ?? "");
  const [orderTime, setOrderTime] = useState(minToClock(a.orderMin ?? 10 * 60));
  const [regDate, setRegDate] = useState(a.regDateKey);
  const [title, setTitle] = useState(a.title);
  const [mainDgId, setMainDgId] = useState(a.mainDgId);
  const [importance, setImportance] = useState<Importance>(a.importance);
  const [deadlineDate, setDeadlineDate] = useState(a.deadlineDateKey);
  const [deadlineTime, setDeadlineTime] = useState(minToClock(a.deadlineMin));
  const [expectedAction, setExpectedAction] = useState(a.expectedAction);
  const [missionId, setMissionId] = useState(a.missionId ?? "");
  const [busy, setBusy] = useState(false);
  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);

  const field = DOC_FIELD[docType];

  const submit = async () => {
    if (!title.trim()) {
      toast.error("موضوع تکلیف را وارد کنید");
      return;
    }
    if (!mainDgId) {
      toast.error("مجری را انتخاب کنید");
      return;
    }
    if (!expectedAction.trim()) {
      toast.error("شرح اقدام مورد انتظار را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await updateAssignment(a.id, {
        docType,
        letterNo: (field.hasNum ? letterNo.trim() : "") || "—",
        regDate,
        title: title.trim(),
        mainDgId,
        cc: a.ccDgIds,
        importance,
        deadlineDate,
        deadlineMin: toMinutes(deadlineTime),
        expectedAction: expectedAction.trim(),
        missionId: missionId || null,
        ...(docContext.trim() ? { docContext: docContext.trim() } : {}),
        ...(docType === "verbal" ? { orderMin: toMinutes(orderTime) } : {}),
      });
      toast.success("تکلیف ویرایش شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };


  return (
    <AdminDialog open onClose={onClose} wide title="ویرایش تکلیف" subtitle={`${DOC_TYPE_LABEL[a.docType]} — ${a.letterNo}`}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="نوع سند">
            <AdminSelect
              value={docType}
              onChange={(e) => {
                setDocType(e.target.value as DocType);
                setLetterNo("—");
                setDocContext("");
              }}
            >
              {Object.entries(DOC_TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
          <Field label="اهمیت">
            <AdminSelect value={importance} onChange={(e) => setImportance(e.target.value as Importance)}>
              {Object.entries(IMPORTANCE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        {field.hasNum && (
          <Field label={field.numLabel}>
            <AdminInput
              value={letterNo}
              onChange={(e) => setLetterNo(e.target.value)}
              placeholder={field.numPlaceholder}
              dir="ltr"
            />
          </Field>
        )}
        {field.ctxLabel && (
          <Field label={field.ctxLabel}>
            <AdminInput
              value={docContext}
              onChange={(e) => setDocContext(e.target.value)}
              placeholder={field.ctxPlaceholder}
            />
          </Field>
        )}
        <Field label="موضوع">
          <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={field.dateLabel} hint={field.hint}>
            <button type="button" className={inputClass} onClick={() => setPickRegDate(true)}>
              <span className="num">{fmtJDate(regDate)}</span>
            </button>
          </Field>
          <Field label="مجری">
            <AdminSelect value={mainDgId} onChange={(e) => setMainDgId(e.target.value)}>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        {docType === "verbal" && (
          <Field label="ساعت دستور" hint="لحظهٔ اعلام شفاهی دستور توسط رئیس">
            <AdminInput type="time" value={orderTime} onChange={(e) => setOrderTime(e.target.value)} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="مهلت (تاریخ)">
            <button type="button" className={inputClass} onClick={() => setPickDeadlineDate(true)}>
              <span className="num">{fmtJDate(deadlineDate)}</span>
            </button>
          </Field>
          <Field label="مهلت (ساعت)">
            <AdminInput type="time" value={deadlineTime} onChange={(e) => setDeadlineTime(e.target.value)} />
          </Field>
        </div>
        <Field label="ماموریت مرتبط (اختیاری)">
          <AdminSelect value={missionId} onChange={(e) => setMissionId(e.target.value)}>
            <option value="">—</option>
            {missions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label="شرح اقدام مورد انتظار">
          <AdminInput value={expectedAction} onChange={(e) => setExpectedAction(e.target.value)} />
        </Field>
      </div>
      <JalaliDatePicker open={pickRegDate} onClose={() => setPickRegDate(false)} value={regDate} onChange={setRegDate} />
      <JalaliDatePicker open={pickDeadlineDate} onClose={() => setPickDeadlineDate(false)} value={deadlineDate} onChange={setDeadlineDate} />
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          ذخیره تغییرات
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

function AssignmentActionDialog({
  action,
  onClose,
  onDone,
}: {
  action: { a: Assignment; kind: ActionKind };
  onClose: () => void;
  onDone: () => void;
}) {
  const { a, kind } = action;
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(a.progress);
  const [lastAction, setLastAction] = useState(a.lastAction);
  const [newDate, setNewDate] = useState(addDaysKey(a.deadlineDateKey, 3));
  const [newTime, setNewTime] = useState(minToClock(a.deadlineMin));
  const [reason, setReason] = useState("");
  const [defectNote, setDefectNote] = useState("");
  const [pickExtDate, setPickExtDate] = useState(false);

  const run = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(okMsg);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const submitProgress = () =>
    run(
      () => recordAssignmentProgress(a.id, progress, lastAction.trim() || a.lastAction),
      "پیشرفت ثبت شد",
    );

  const submitExt = () => {
    if (reason.trim().length < 3) {
      toast.error("دلیل تمدید را وارد کنید");
      return;
    }
    return run(
      () => requestAssignmentExtension(a.id, { newDate, newMin: toMinutes(newTime), reason: reason.trim() }),
      "درخواست تمدید ثبت شد",
    );
  };

  if (kind === "progress") {
    return (
      <AdminDialog open onClose={onClose} title="ثبت پیشرفت" subtitle={a.title}>
        <Field label="درصد پیشرفت" hint="رسیدن به ۱۰۰٪، تکلیف را به «در انتظار اختتام» می‌برد">
          <input
            type="range"
            min={0}
            max={100}
            step={10}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full"
            style={{ accentColor: "var(--cprimary)" }}
          />
          <div className="mt-1 text-left">
            <span className="num font-extrabold text-cprimary">{toFa(progress)}٪</span>
          </div>
        </Field>
        <Field label="خلاصهٔ آخرین اقدام">
          <AdminTextarea value={lastAction} onChange={(e) => setLastAction(e.target.value)} />
        </Field>
        <div className="mt-5 flex justify-end gap-2">
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => void submitProgress()}>
            ثبت پیشرفت
          </AdminButton>
        </div>
      </AdminDialog>
    );
  }

  if (kind === "ext") {
    return (
      <AdminDialog open onClose={onClose} title="درخواست تمدید مهلت" subtitle={a.title}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="مهلت جدید">
            <button type="button" className={inputClass} onClick={() => setPickExtDate(true)}>
              <span className="num">{fmtJDate(newDate)}</span>
            </button>
          </Field>
          <Field label="ساعت">
            <AdminInput type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
          </Field>
        </div>
        <Field label="دلیل تمدید">
          <AdminTextarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="دلیل درخواست تمدید مهلت..."
          />
        </Field>
        <JalaliDatePicker open={pickExtDate} onClose={() => setPickExtDate(false)} value={newDate} onChange={setNewDate} />
        <div className="mt-5 flex justify-end gap-2">
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => void submitExt()}>
            ارسال درخواست
          </AdminButton>
        </div>
      </AdminDialog>
    );
  }


  if (kind === "ext-decide") {
    return (
      <AdminDialog open onClose={onClose} title="تصمیم دربارهٔ تمدید" subtitle={a.title}>
        <div className="rounded-xl border border-cborder bg-ccard2 p-4">
          <div className="flex items-center justify-between gap-3 border-b border-cborder/60 pb-2 text-[12px]">
            <span className="text-cmuted">مهلت درخواستی</span>
            <span className="num font-bold text-csoft">
              {fmtJDate(a.extRequest!.newDateKey)} — {fmtTime(a.extRequest!.newMin)}
            </span>
          </div>
          <p className="mt-2 text-[12.5px] leading-6 text-csoft">{a.extRequest!.reason}</p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <AdminButton tone="danger" busy={busy} onClick={() => run(() => resolveAssignmentExtension(a.id, false), "درخواست تمدید رد شد")}>
            رد درخواست
          </AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => run(() => resolveAssignmentExtension(a.id, true), "تمدید تایید شد")}>
            تایید تمدید
          </AdminButton>
        </div>
      </AdminDialog>
    );
  }

  if (kind === "closure-decide") {
    return (
      <AdminDialog open onClose={onClose} title="تصمیم دربارهٔ اختتام" subtitle={a.title}>
        <p className="text-[12.5px] leading-6 text-csoft">
          مجری پایان اقدام را اعلام کرده است. در صورت تایید، تکلیف بایگانی می‌شود؛ در صورت نقص، آن را شرح دهید تا به چرخهٔ اقدام بازگردد.
        </p>
        <div className="mt-4 space-y-3">
          <Field label="نقص (در صورت رد)">
            <AdminTextarea
              value={defectNote}
              onChange={(e) => setDefectNote(e.target.value)}
              placeholder="نقص یا کمبود گزارش..."
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <AdminButton
              tone="danger"
              busy={busy}
              onClick={() => run(() => resolveAssignmentClosure(a.id, false, defectNote.trim() || undefined), "اختتام رد شد و نقص ثبت گردید")}
            >
              رد و بازگشت به چرخه
            </AdminButton>
            <AdminButton tone="primary" busy={busy} onClick={() => run(() => resolveAssignmentClosure(a.id, true), "تکلیف بایگانی شد")}>
              تایید و بایگانی
            </AdminButton>
          </div>
        </div>
      </AdminDialog>
    );
  }

  const confirmMeta =
    kind === "closure-submit"
      ? {
          title: "اعلام پایان اقدام",
          body: "با تایید، تکلیف به «در انتظار اختتام» منتقل و برای تصمیم مسئول دفتر ارسال می‌شود.",
          ok: "اعلام پایان اقدام",
          tone: "primary" as const,
        }
      : kind === "reminder"
        ? {
            title: "ارسال تذکر پیگیری",
            body: "تذکر پیگیری به مدیرکل مجری ارسال می‌شود.",
            ok: "ارسال تذکر",
            tone: "primary" as const,
          }
        : kind === "terminate"
          ? {
              title: "تایید نهایی و خاتمهٔ مستقیم",
              body: "این اقدام بدون چرخهٔ اختتام، تکلیف را خاتمه داده و بایگانی می‌کند.",
              ok: "خاتمهٔ تکلیف",
              tone: "danger" as const,
            }
          : {
              title: "بازگشایی تکلیف",
              body: "تکلیف به چرخهٔ اقدام بازمی‌گردد.",
              ok: "بازگشایی",
              tone: "primary" as const,
            };

  const runConfirm = () => {
    const fn =
      kind === "closure-submit"
        ? () => submitAssignmentClosure(a.id)
        : kind === "reminder"
          ? () => sendAssignmentReminder(a.id)
          : kind === "terminate"
            ? () => terminateAssignment(a.id)
            : () => reopenAssignment(a.id);
    const msg =
      kind === "closure-submit"
        ? "پایان اقدام اعلام شد"
        : kind === "reminder"
          ? "تذکر پیگیری ارسال شد"
          : kind === "terminate"
            ? "تکلیف خاتمه یافت و بایگانی شد"
            : "تکلیف بازگشایی شد";
    return run(fn, msg);
  };

  return (
    <AdminDialog open onClose={onClose} title={confirmMeta.title} subtitle={a.title}>
      <p className="text-[12.5px] leading-6 text-csoft">{confirmMeta.body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone={confirmMeta.tone} busy={busy} onClick={() => void runConfirm()}>
          {confirmMeta.ok}
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

