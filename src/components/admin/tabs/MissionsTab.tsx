"use client";

// تب مدیریت ماموریت‌ها — فهرست سفرها، وضعیت و بستن/بازکردن
//
// بستن ماموریت = `isClosed=true` (حذف فیزیکی در پنل انجام نمی‌شود تا
// پیوند جلسات و تکالیف سفر حفظ شود).

import { useEffect, useMemo, useState } from "react";
import { Search, Plane, Lock, Unlock } from "lucide-react";
import { toast } from "sonner";
import { fetchAllMissions } from "@/lib/admin-api";
import { patchMission } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { MISSION_STATUS, type Mission } from "@/lib/types";
import { toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import {
  AdminButton,
  AdminCard,
  Badge,
  CardHeader,
  EmptyState,
  TableWrap,
  Td,
  Th,
} from "../ui";

type StatusFilter = "" | "open" | "closed";

export function MissionsTab() {
  const [rows, setRows] = useState<Mission[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await fetchAllMissions());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((m) => {
        if (status === "open" && m.closed) return false;
        if (status === "closed" && !m.closed) return false;
        if (!q) return true;
        return m.title.toLowerCase().includes(q) || m.destination.toLowerCase().includes(q);
      })
      .sort((a, b) => (a.startDateKey < b.startDateKey ? 1 : -1));
  }, [rows, query, status]);

  const toggleClosed = async (m: Mission) => {
    setBusyId(m.id);
    try {
      const updated = await patchMission(m.id, { closed: !m.closed });
      setRows((prev) => prev.map((x) => (x.id === m.id ? updated : x)));
      toast.success(m.closed ? "ماموریت بازگشایی شد" : "ماموریت بسته شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminCard>
        <CardHeader
          title="ماموریت‌ها"
          subtitle={`${toFa(rows.length)} ماموریت — ${toFa(rows.filter((m) => !m.closed).length)} باز`}
        />

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی عنوان یا مقصد..."
              className="w-full bg-transparent text-[12px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="max-w-[180px] rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12.5px] font-semibold text-ctext outline-none focus:border-cprimary/60"
          >
            <option value="">همه</option>
            <option value="open">باز</option>
            <option value="closed">بسته‌شده</option>
          </select>
        </div>

        {loading ? (
          <EmptyState icon={<Plane size={20} />} title="در حال بارگذاری ماموریت‌ها..." />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Plane size={20} />} title="ماموریتی یافت نشد" />
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <Th>عنوان</Th>
                <Th>مقصد</Th>
                <Th>از تاریخ</Th>
                <Th>تا تاریخ</Th>
                <Th>وضعیت</Th>
                <Th className="text-left">عملیات</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id} className={m.closed ? "opacity-60" : ""}>
                  <Td className="font-bold">{m.title}</Td>
                  <Td className="text-csoft">{m.destination}</Td>
                  <Td className="num text-csoft">{fmtJDate(m.startDateKey)}</Td>
                  <Td className="num text-csoft">{fmtJDate(m.endDateKey)}</Td>
                  <Td>
                    {m.closed ? (
                      <Badge tone="neutral">{MISSION_STATUS.closed}</Badge>
                    ) : (
                      <Badge tone="primary">باز</Badge>
                    )}
                  </Td>
                  <Td className="text-left">
                    <AdminButton busy={busyId === m.id} onClick={() => void toggleClosed(m)}>
                      {m.closed ? <Unlock size={13} /> : <Lock size={13} />}
                      {m.closed ? "بازگشایی" : "بستن"}
                    </AdminButton>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </AdminCard>
    </div>
  );
}
