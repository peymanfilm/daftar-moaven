"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest, errorMessage } from "@/lib/api";

type User = { id: string; name: string; roleTitle: string; userRole: string };
type Unit = { id: string; name: string };
type Grant = { id: string; userId: string; unitId: string; kind: "membership" | "supervision"; canWrite: boolean };
type GrantAudit = { id: string; userId: string; action: string; reason: string; createdAt: string; actor: { name: string }; unit: { name: string } };
type GrantData = { users: User[]; units: Unit[]; grants: Grant[]; audits: GrantAudit[] };

export function StatisticsGrants() {
  const [data, setData] = useState<GrantData | null>(null);
  const [userId, setUserId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [canWrite, setCanWrite] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setData(await apiRequest<GrantData>("/api/statistics/grants", "GET"));
      setError("");
    } catch (err) { setError(errorMessage(err)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const selectedUser = data?.users.find((user) => user.id === userId);
  const save = async (grant?: Grant) => {
    if (reason.trim().length < 3) { setError("دلیل تغییر را با حداقل سه نویسه وارد کنید."); return; }
    const targetUser = grant?.userId ?? userId;
    const targetUnit = grant?.unitId ?? unitId;
    if (!targetUser || !targetUnit) { setError("کاربر و اداره را انتخاب کنید."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      await apiRequest("/api/statistics/grants", "POST", { body: { userId: targetUser, unitId: targetUnit, kind: grant?.kind ?? (selectedUser?.userRole === "boss" ? "supervision" : "membership"), canWrite: grant?.canWrite ?? (selectedUser?.userRole !== "boss" && canWrite), revoke: !!grant, reason } });
      setReason(""); setMessage(grant ? "تخصیص لغو شد." : "تخصیص ثبت شد."); await load();
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  const inputClass = "min-h-12 w-full rounded-xl border border-cborder bg-ccard px-3 text-sm text-ctext";
  return (
    <section className="space-y-4 rounded-2xl border border-cborder bg-ccard p-4 sm:p-5" dir="rtl">
      <div><h2 className="text-base font-bold text-ctext">محدوده دسترسی آمار اداره‌ها</h2><p className="mt-1 text-sm leading-6 text-cmuted">بدون تخصیص صریح، هیچ آماری در دسترس کاربر نیست. نظارت معاون فقط برای مشاهده است.</p></div>
      {error && <p role="alert" className="rounded-xl border border-cdanger/30 bg-cdanger/10 p-3 text-sm text-cdanger">{error}</p>}
      {message && <p role="status" className="text-sm text-cprimary">{message}</p>}
      {!data ? <button type="button" onClick={() => void load()} className="min-h-12 text-sm text-cprimary">{error ? "تلاش دوباره" : "در حال بارگذاری…"}</button> : <>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm text-csoft"><span>کاربر</span><select className={inputClass} value={userId} onChange={(event) => setUserId(event.target.value)}><option value="">انتخاب کاربر</option>{data.users.map((user) => <option key={user.id} value={user.id}>{user.name} — {user.roleTitle}</option>)}</select></label>
          <label className="space-y-1 text-sm text-csoft"><span>اداره</span><select className={inputClass} value={unitId} onChange={(event) => setUnitId(event.target.value)}><option value="">انتخاب اداره</option>{data.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select></label>
        </div>
        {selectedUser?.userRole !== "boss" && <label className="flex min-h-12 items-center gap-3 text-sm text-ctext"><input type="checkbox" checked={canWrite} onChange={(event) => setCanWrite(event.target.checked)} />اجازه ثبت و اصلاح آمار</label>}
        <label className="block space-y-1 text-sm text-csoft"><span>دلیل تغییر یا لغو</span><input className={inputClass} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} /></label>
        <button type="button" disabled={busy} onClick={() => void save()} className="min-h-12 rounded-xl bg-cprimary px-5 text-sm font-bold text-white disabled:opacity-50">ثبت یا تغییر تخصیص</button>
        <div className="space-y-2"><h3 className="font-bold text-ctext">تخصیص‌های فعلی</h3>{data.grants.length === 0 ? <p className="text-sm text-cmuted">هنوز تخصیصی ثبت نشده است.</p> : data.grants.map((grant) => <div key={grant.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cborder bg-ccard2 p-3"><div className="min-w-0 text-sm text-ctext"><p className="font-bold">{data.users.find((user) => user.id === grant.userId)?.name ?? "کاربر غیرفعال"} · {data.units.find((unit) => unit.id === grant.unitId)?.name ?? "اداره غیرفعال"}</p><p className="mt-1 text-cmuted">{grant.kind === "supervision" ? "نظارت و مشاهده" : grant.canWrite ? "عضویت، مشاهده و ثبت" : "عضویت و مشاهده"}</p></div><button type="button" disabled={busy} onClick={() => void save(grant)} className="min-h-12 rounded-lg border border-cdanger/30 px-4 text-sm text-cdanger disabled:opacity-50">لغو تخصیص</button></div>)}</div>
        <details className="rounded-xl border border-cborder p-3"><summary className="min-h-12 cursor-pointer text-sm font-bold text-ctext">تاریخچه تغییر تخصیص‌ها</summary><div className="space-y-2">{data.audits.length === 0 ? <p className="text-sm text-cmuted">تغییری ثبت نشده است.</p> : data.audits.map((audit) => <div key={audit.id} className="rounded-xl bg-ccard2 p-3 text-sm leading-6 text-csoft"><p className="font-bold text-ctext">{audit.action === "revoke" ? "لغو" : audit.action === "update" ? "تغییر" : "تخصیص"} · {data.users.find((user) => user.id === audit.userId)?.name ?? "کاربر غیرفعال"} · {audit.unit.name}</p><p>{audit.actor.name} · {new Date(audit.createdAt).toLocaleString("fa-IR")}</p><p>دلیل: {audit.reason}</p></div>)}</div></details>
      </>}
    </section>
  );
}
