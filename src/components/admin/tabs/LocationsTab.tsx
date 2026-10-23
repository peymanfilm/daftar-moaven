"use client";

// تب مدیریت مکان‌ها و اتاق‌های جلسه — فهرست مرجع نرمال‌شده
//
// این جدول جایگزین متن آزادِ نام مکان در جلسات است؛ جلسات پیوندخورده
// «عکس لحظه‌ای» نام را نگه می‌دارند تا سابقهٔ تاریخی دست‌نخورده بماند.

import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Pencil, MapPin, Power, PowerOff } from "lucide-react";
import { toast } from "sonner";
import {
  createLocation,
  deactivateLocation,
  fetchLocations,
  updateLocation,
  LOCATION_KIND_LABEL,
  type AdminLocation,
  type CreateLocationInput,
  type LocationKind,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import {
  AdminButton,
  AdminCard,
  AdminDialog,
  AdminInput,
  AdminSelect,
  Badge,
  CardHeader,
  EmptyState,
  Field,
  AdminPagination,
  TableWrap,
  Td,
  Th,
} from "../ui";

const KINDS = Object.keys(LOCATION_KIND_LABEL) as LocationKind[];

export function LocationsTab() {
  const [rows, setRows] = useState<AdminLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<AdminLocation | null>(null);
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const load = async () => {
    setLoading(true);
    try {
      setRows(await fetchLocations(true));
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
    if (!q) return rows;
    return rows.filter((l) => l.name.toLowerCase().includes(q));
  }, [rows, query]);

  useEffect(() => {
    setPage(1);
  }, [query]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const toggleActive = async (l: AdminLocation) => {
    try {
      if (l.isActive) {
        await deactivateLocation(l.id);
        toast.success("مکان غیرفعال شد", { description: "در فرم‌های جدید پیشنهاد نمی‌شود" });
      } else {
        await updateLocation(l.id, { isActive: true });
        toast.success("مکان فعال شد");
      }
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminCard>
        <CardHeader
          title="مکان‌ها و اتاق‌های جلسه"
          subtitle={`${toFa(rows.length)} مکان — ${toFa(rows.filter((l) => l.isActive).length)} فعال`}
          action={
            <AdminButton tone="primary" onClick={() => setCreating(true)}>
              <Plus size={15} />
              مکان جدید
            </AdminButton>
          }
        />

        <div className="border-b border-cborder px-4 py-3">
          <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی نام مکان..."
              className="w-full bg-transparent text-[12px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>
        </div>

        {loading ? (
          <EmptyState icon={<MapPin size={20} />} title="در حال بارگذاری مکان‌ها..." />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<MapPin size={20} />} title="مکانی یافت نشد" />
        ) : (
          <>
          <TableWrap>
            <thead>
              <tr>
                <Th>نام مکان</Th>
                <Th>نوع</Th>
                <Th>ظرفیت</Th>
                <Th>جلسات پیوندخورده</Th>
                <Th>وضعیت</Th>
                <Th className="text-left">عملیات</Th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((l) => (
                <tr key={l.id} className={l.isActive ? "" : "opacity-60"}>
                  <Td className="font-bold">{l.name}</Td>
                  <Td className="text-csoft">{LOCATION_KIND_LABEL[l.kind]}</Td>
                  <Td className="num text-csoft">{l.capacity ? `${toFa(l.capacity)} نفر` : "—"}</Td>
                  <Td className="num text-csoft">{toFa(l.meetingCount ?? 0)}</Td>
                  <Td>
                    {l.isActive ? <Badge tone="success">فعال</Badge> : <Badge tone="danger">غیرفعال</Badge>}
                  </Td>
                  <Td className="text-left">
                    <div className="flex justify-end gap-1.5">
                      <AdminButton onClick={() => setEditing(l)}>
                        <Pencil size={13} />
                        ویرایش
                      </AdminButton>
                      <AdminButton tone={l.isActive ? "danger" : "ghost"} onClick={() => void toggleActive(l)}>
                        {l.isActive ? <PowerOff size={13} /> : <Power size={13} />}
                        {l.isActive ? "غیرفعال" : "فعال"}
                      </AdminButton>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <AdminPagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </>)}

      </AdminCard>

      {(creating || editing) && (
        <LocationFormDialog
          location={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function LocationFormDialog({
  location,
  onClose,
  onSaved,
}: {
  location: AdminLocation | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(location);
  const [name, setName] = useState(location?.name ?? "");
  const [kind, setKind] = useState<LocationKind>(location?.kind ?? "room");
  const [capacity, setCapacity] = useState(location?.capacity ? String(location.capacity) : "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (name.trim().length < 2) return toast.error("نام مکان را وارد کنید");
    const cap = capacity.trim() ? Number(capacity) : null;
    if (cap !== null && (!Number.isInteger(cap) || cap <= 0)) {
      return toast.error("ظرفیت باید عددی مثبت باشد");
    }

    setBusy(true);
    try {
      const input: CreateLocationInput = { name: name.trim(), kind, capacity: cap };
      if (isEdit && location) {
        await updateLocation(location.id, input);
        toast.success("مکان به‌روزرسانی شد");
      } else {
        await createLocation(input);
        toast.success("مکان جدید ثبت شد");
      }
      onSaved();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog
      open
      onClose={onClose}
      title={isEdit ? "ویرایش مکان" : "افزودن مکان جدید"}
      subtitle={isEdit ? location?.name : "مکان‌ها در فرم ثبت جلسه پیشنهاد داده می‌شوند"}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نام مکان" className="sm:col-span-2">
          <AdminInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثال: اتاق جلسات اختصاصی معاونت"
          />
        </Field>
        <Field label="نوع مکان">
          <AdminSelect value={kind} onChange={(e) => setKind(e.target.value as LocationKind)}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {LOCATION_KIND_LABEL[k]}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label="ظرفیت (اختیاری)" hint="تعداد تقریبی نفرات">
          <AdminInput
            dir="ltr"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="20"
            className="num text-left"
          />
        </Field>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          {isEdit ? "ذخیرهٔ تغییرات" : "ثبت مکان"}
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
