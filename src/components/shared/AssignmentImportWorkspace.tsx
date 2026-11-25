"use client";

import { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { ApiClientError, apiRequest, errorMessage } from "@/lib/api";
import { fetchUsers, type ServerUser } from "@/lib/endpoints";
import { buildDirectiveGroups, buildRowPayload, directiveGroupLabel, IMPORT_COLS, matchHeaders, type ImportRow, type ImportRowKey } from "@/lib/assignment-import";
import {
  ASSIGNMENT_IMPORT_DIRECTIVE_GUIDE_LINES,
  ASSIGNMENT_IMPORT_DIRECTIVE_HEADERS,
  ASSIGNMENT_IMPORT_TEMPLATES,
  ASSIGNMENT_IMPORT_COUNCIL_HEADERS,
  ASSIGNMENT_IMPORT_GUIDE_LINES,
  assignmentDirectiveTemplateMarker,
  assignmentImportTemplateMarker,
  validateAssignmentImportTemplate,
  validateDirectiveTemplate,
} from "@/lib/assignment-import-templates";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { isNative, saveNativeTemplate } from "@/lib/native";
import { DOC_TYPE_LABEL, type DocType } from "@/lib/types";
import { importBatchDigest, parseImportRecovery, type ImportBatch, type ImportRecovery } from "@/lib/assignment-import-recovery";
import { assertSafeAssignmentWorkbook } from "@/lib/assignment-workbook-safety";

const field = "min-h-12 w-full rounded-xl border border-cborder bg-ccard px-3 text-sm text-ctext";
const button = "min-h-12 rounded-xl border border-cborder px-4 text-sm font-bold text-ctext disabled:opacity-50";
const types: DocType[] = ["note", "council", "memo", "verbal"];

export function AssignmentImportWorkspace({ initialType, actorId, onDone }: { initialType?: DocType; actorId: string; onDone: () => void }) {
  const storageKey = `assignment-import-pending:${actorId}`;
  const recoveryKey = `${storageKey}:recovery`;
  const [type, setType] = useState<DocType>(initialType ?? "council");
  const [users, setUsers] = useState<ServerUser[] | null>(null);
  const [batch, setBatch] = useState<ImportBatch | null>(null);
  const [recovery, setRecovery] = useState<ImportRecovery | null>(null);
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const loadUsers = useCallback(async () => {
    setUsersLoading(true); setUsersError("");
    try { setUsers(await fetchUsers()); }
    catch (err) { setUsersError(errorMessage(err)); }
    finally { setUsersLoading(false); }
  }, []);
  useEffect(() => {
    void loadUsers();
    try {
      const metadata = localStorage.getItem(recoveryKey);
      const restoredRecovery = metadata ? parseImportRecovery(metadata) : null;
      if (restoredRecovery) { setRecovery(restoredRecovery); setType(restoredRecovery.type); setPending(true); }
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const restored = JSON.parse(saved) as ImportBatch;
        setPending(true); setType(restored.type);
        if (!restoredRecovery) setBatch(restored);
        else if (restored.requestKey === restoredRecovery.requestKey && restored.type === restoredRecovery.type) {
          void importBatchDigest(restored).then((digest) => {
            if (digest === restoredRecovery.digest) setBatch(restored);
            else setError("داده نشست با درخواست قبلی تطبیق ندارد؛ فایل اصلی را دوباره انتخاب کنید.");
          }).catch(() => setError("بررسی درخواست قبلی ممکن نشد؛ فایل اصلی را دوباره انتخاب کنید."));
        } else { setType(restoredRecovery.type); setError("داده نشست با درخواست قبلی تطبیق ندارد؛ فایل اصلی را دوباره انتخاب کنید."); }
      }
    } catch { setError("بازیابی درخواست قبلی ممکن نشد؛ پیش از ثبت دوباره با مدیر سامانه بررسی کنید."); setPending(true); }
  }, [loadUsers, recoveryKey, storageKey]);
  const download = async () => {
    try {
      // ابلاغیه → قالب اداره‌کل‌محور (۶ ستون؛ مبنای گروه‌بندی اداره کل)؛
      // مصوبه → تمپلیت رسمی ۹ ستونی (همان فایل ارسالی کاربر)؛ سایر انواع → ستون‌های کامل نوع
      const isDirective = type === "memo";
      const columns = [...(isDirective
        ? ASSIGNMENT_IMPORT_DIRECTIVE_HEADERS
        : type === "council"
          ? ASSIGNMENT_IMPORT_COUNCIL_HEADERS
          : ASSIGNMENT_IMPORT_TEMPLATES[type].map((column) => IMPORT_COLS[column]))];
      const guideLines = isDirective ? ASSIGNMENT_IMPORT_DIRECTIVE_GUIDE_LINES : ASSIGNMENT_IMPORT_GUIDE_LINES;
      const marker = isDirective ? assignmentDirectiveTemplateMarker() : assignmentImportTemplateMarker(type);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([columns]), "تکالیف");
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([[marker], ...guideLines.map((line) => [line])]), "راهنما");
      const name = isDirective ? "assignment-memo-directive-v1.xlsx" : `assignment-${type}-v1.xlsx`;
      if (isNative()) { await saveNativeTemplate(name, new Uint8Array(XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer)); setNotice("قالب ذخیره شد."); }
      else XLSX.writeFile(workbook, name);
    } catch (err) { setError(errorMessage(err)); }
  };
  const choose = async (file: File) => {
    setError(""); setNotice("");
    if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > 2 * 1024 * 1024) { setError("فایل xlsx حداکثر دو مگابایت انتخاب کنید."); return; }
    try {
      const fileBuffer = await file.arrayBuffer();
      const safeBuffer = assertSafeAssignmentWorkbook(fileBuffer);
      const workbook = XLSX.read(safeBuffer, { type: "array" });
      const sheet = workbook.Sheets["تکالیف"];
      const guide = workbook.Sheets["راهنما"];
      if (!sheet || !guide) throw new Error("قالب قدیمی یا ناقص است؛ قالب اختصاصی جدید را دریافت و داده‌ها را به آن منتقل کنید.");
      const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1");
      if (range.e.r > 200 || range.e.c > 29) throw new Error("محدوده فایل بیش از ۲۰۰ ردیف یا ۳۰ ستون است.");
      const marker = String(guide.A1?.v ?? "");
      const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: "", blankrows: true });
      const header = (matrix[0] ?? []).map(String);
      const matched = matchHeaders(header);
      const columns = Object.keys(matched);
      if (header.filter((item) => item.trim()).length !== columns.length) throw new Error("ستون ناشناخته یا تکراری در فایل وجود دارد.");
      // ابلاغیه — قالب اداره‌کل‌محور با مارکر اختصاصی اعتبارسنجی می‌شود
      const isDirective = type === "memo" && marker === assignmentDirectiveTemplateMarker();
      const issues = isDirective
        ? validateDirectiveTemplate(marker, columns)
        : validateAssignmentImportTemplate(type, marker, columns);
      if (issues.length) throw new Error(issues.join(" "));
      const data = matrix.slice(1);
      while (data.length && data[data.length - 1].every((value) => !String(value).trim())) data.pop();
      if (!data.length || data.length > 200) throw new Error("فایل باید بین ۱ تا ۲۰۰ ردیف داشته باشد.");
      if (data.some((cells) => cells.every((value) => !String(value).trim()))) throw new Error("ردیف خالی میان داده‌ها را حذف کنید تا شماره خطاها درست باشد.");
      const rows = data.map((cells) => Object.fromEntries((Object.entries(matched) as [ImportRowKey, number][]).map(([key, index]) => [key, String(cells[index] ?? "").trim()]).filter(([, value]) => value)) as ImportRow);
      const next = { requestKey: recovery?.requestKey ?? crypto.randomUUID(), type, marker, columns, rows };
      if (recovery && await importBatchDigest(next) !== recovery.digest) throw new Error("فایل با درخواست قبلی یکسان نیست؛ همان فایل و داده‌های قبلی را انتخاب کنید.");
      setBatch(next);
    } catch (err) { setBatch(null); setError(errorMessage(err)); }
  };
  // حالت ابلاغیهٔ اداره‌کل‌محور — پیش‌نمایش و گیت ثبت با «گروه‌ها» است نه ردیف‌ها
  const isDirectiveBatch = batch?.type === "memo" && batch.marker === assignmentDirectiveTemplateMarker();
  const results = batch && users && !isDirectiveBatch ? batch.rows.map((row) => buildRowPayload({ ...row, type: batch.type }, users)) : [];
  const directiveGroups = batch && users && isDirectiveBatch ? buildDirectiveGroups(batch.rows, users) : null;
  const directiveValid = directiveGroups ? directiveGroups.every((group) => group.errors.length === 0 && Boolean(group.directorId)) : false;
  const submit = async () => {
    if (!batch || (!pending && (!users || (isDirectiveBatch ? !directiveValid : results.some((result) => !result.ok))))) return;
    setBusy(true); setError("");
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(batch));
      const metadata = { requestKey: batch.requestKey, type: batch.type, digest: await importBatchDigest(batch) };
      localStorage.setItem(recoveryKey, JSON.stringify(metadata)); setRecovery(metadata);
      setPending(true);
      const result = await apiRequest<{ created: number; replayed: boolean }>("/api/assignments/import/batch", "POST", { body: batch });
      sessionStorage.removeItem(storageKey); localStorage.removeItem(recoveryKey); setRecovery(null); setPending(false); setBatch(null);
      setNotice(`${toFa(result.created)} تکلیف ${result.replayed ? "پیش‌تر ثبت شده بود" : "ثبت شد"}.`); onDone();
    } catch (err) {
      if (!pending && err instanceof ApiClientError && (err.status === 400 || err.status === 413)) {
        sessionStorage.removeItem(storageKey); localStorage.removeItem(recoveryKey); setRecovery(null); setPending(false);
        const details = Array.isArray(err.details) ? err.details.map((item: { row?: number; errors?: string[] }) => item.row ? `ردیف ${toFa(item.row)}: ${(item.errors ?? []).join("؛ ")}` : String(item)).join(" — ") : "";
        setError(`${errorMessage(err)} ${details}`);
      } else setError(`${errorMessage(err)}؛ برای جلوگیری از تکرار، همین درخواست را دوباره بررسی کنید.`);
    }
    finally { setBusy(false); }
  };
  return <div className="space-y-4 pb-4 text-ctext" dir="rtl">
    <p className="text-sm leading-6 text-cmuted">قالب مخصوص نوع انتخابی را دریافت و تکمیل کنید. همه ردیف‌ها با هم ثبت می‌شوند؛ فایل قدیمی را به قالب جدید منتقل کنید.</p>
    {error && <p role="alert" className="rounded-xl border border-cdanger/30 bg-cdanger/10 p-3 text-sm leading-6 text-cdanger">{error}</p>}
    {usersError && <div role="alert" className="space-y-2 rounded-xl border border-cdanger/30 bg-cdanger/10 p-3 text-sm leading-6 text-cdanger"><p>دریافت فهرست کاربران ناموفق بود: {usersError}</p><button type="button" className={button} disabled={usersLoading} onClick={() => void loadUsers()}>{usersLoading ? "در حال دریافت…" : "تلاش دوباره برای دریافت کاربران"}</button></div>}
    {notice && <p role="status" className="rounded-xl border border-cborder bg-ccard2 p-3 text-sm">{notice}</p>}
    {pending && <p className="rounded-xl border border-cborder bg-ccard2 p-3 text-sm leading-6">نتیجه درخواست قبلی نامشخص است. {batch ? "همان درخواست را دوباره ارسال کنید." : "فایل اصلی را دوباره انتخاب کنید؛ فقط فایل دارای همان محتوا پذیرفته می‌شود."}</p>}
    <label className="block text-sm text-csoft">نوع تکلیف<select className={field} value={type} disabled={pending || busy} onChange={(event) => { setType(event.target.value as DocType); setBatch(null); }}>{types.map((item) => <option key={item} value={item}>{DOC_TYPE_LABEL[item]}</option>)}</select></label>
    <div className="flex flex-wrap gap-2"><button className={button} type="button" onClick={() => void download()}>دریافت قالب {DOC_TYPE_LABEL[type]}</button><label className={`${button} flex cursor-pointer items-center ${(pending && !!batch) || busy ? "opacity-50" : ""}`}>انتخاب فایل<input type="file" accept=".xlsx" className="sr-only" disabled={(pending && !!batch) || busy || (pending && !recovery)} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void choose(file); }} /></label></div>
    {batch && <div className="space-y-3">{directiveGroups ? <><h3 className="font-bold">پیش‌نمایش {toFa(directiveGroups.length)} ابلاغیه از {toFa(batch.rows.length)} ردیف — گروه‌بندی بر مبنای «اداره کل»</h3>{!users && <p className="text-sm text-cmuted">{usersLoading ? "در حال دریافت فهرست کاربران…" : "فهرست کاربران دریافت نشده است؛ برای ثبت جدید اتصال را بررسی کنید."}</p>}{directiveGroups.map((group, index) => <div key={index} className="space-y-1 rounded-xl border border-cborder bg-ccard p-3 text-sm"><p className="font-bold">ابلاغیه <span className="num">{toFa(index + 1)}</span> · {directiveGroupLabel(group)}</p><p className="text-cmuted">بندها: <span className="num">{toFa(group.clauses.length)}</span> · مهلت: {group.deadlineDateKey ? fmtJDate(group.deadlineDateKey) : "ثبت نشده"}</p>{group.errors.length > 0 && <p className="leading-6 text-cdanger">{group.errors.join("؛ ")}</p>}</div>)}</> : <><h3 className="font-bold">پیش‌نمایش {toFa(batch.rows.length)} ردیف</h3>{!users && <p className="text-sm text-cmuted">{usersLoading ? "در حال دریافت فهرست کاربران…" : "فهرست کاربران دریافت نشده است؛ برای ثبت جدید اتصال را بررسی کنید."}</p>}{batch.rows.map((row, index) => <div key={index} className="space-y-1 rounded-xl border border-cborder bg-ccard p-3 text-sm"><p className="font-bold">ردیف <span className="num">{toFa(index + 2)}</span> · {row.subject || "بدون موضوع"}</p><p className="text-cmuted">مجری: {row.executors || "ثبت نشده"} · مهلت: {row.deadlineDate || "ثبت نشده"}</p>{results[index] && !results[index].ok && <p className="leading-6 text-cdanger">{results[index].errors.join("؛ ")}</p>}</div>)}</>}<button type="button" className="min-h-12 w-full rounded-xl bg-cprimary px-4 text-sm font-bold text-white disabled:opacity-50" disabled={busy || (!pending && (!users || (isDirectiveBatch ? !directiveValid : results.some((result) => !result.ok))))} onClick={() => void submit()}>{busy ? "در حال ثبت…" : pending ? "بررسی و ارسال دوباره درخواست" : isDirectiveBatch ? "ثبت همه ابلاغیه‌ها" : "ثبت همه ردیف‌ها"}</button></div>}
  </div>;
}
