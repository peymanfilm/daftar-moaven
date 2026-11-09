"use client";

// مدیریت دفترچهٔ مخاطبین سازمانی (موبایل) — افزودن، ویرایش، حذف و جست‌وجو
// همان مخاطبین وب؛ تغییرات فوراً روی سرور ثبت و در همهٔ دستگاه‌ها دیده می‌شود.

import { useEffect, useMemo, useState } from "react";
import { Check, Pencil, Plus, Search, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "./Pickers";
import { createContact, deleteContact, fetchContacts, updateContact, type Contact, type ContactInput } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { isContactPickerSupported, pickDeviceContacts } from "@/lib/contact-import";

export function ContactsManagerSheet({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{ mode: "create" } | { mode: "edit"; contact: Contact } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setContacts(await fetchContacts());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void load();
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) =>
      [c.name, c.position, c.org, c.mobile].filter(Boolean).join(" ").toLowerCase().includes(q),
    );
  }, [contacts, query]);

  const removeContact = async (c: Contact) => {
    if (!window.confirm(`«${c.name}» از دفترچه حذف شود؟\nسابقهٔ حضور او در جلسات قبلی حفظ می‌شود.`)) return;
    setBusy(true);
    try {
      await deleteContact(c.id);
      toast.success("مخاطب حذف شد");
      await load();
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const addFromDevice = async () => {
    if (!isContactPickerSupported()) {
      toast.error("مرورگر فعلی دسترسی به مخاطبین گوشی را پشتیبانی نمی‌کند", {
        description: "این قابلیت فقط در Chrome اندروید و برخی مرورگرهای موبایل موجود است",
      });
      return;
    }
    try {
      const picked = await pickDeviceContacts();
      if (!picked || picked.length === 0) {
        toast.info("مخاطبی انتخاب نشد");
        return;
      }
      let added = 0;
      for (const p of picked) {
        await createContact({ name: p.name, mobile: p.mobile ?? null, position: null, org: null, notes: null });
        added += 1;
      }
      toast.success(`${added} مخاطب از گوشی اضافه شد`);
      await load();
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "دسترسی به مخاطبین گوشی انجام نشد");
    }
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title="دفترچهٔ مخاطبین">
        <div className="flex gap-2 px-1 pb-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجو..."
              className="w-full bg-transparent text-[14px] font-semibold outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setEditing({ mode: "create" })}
            aria-label="مخاطب جدید"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl bg-cprimary text-white transition-transform active:scale-95"
          >
            <Plus size={18} />
          </button>
          {isContactPickerSupported() && (
            <button
              type="button"
              onClick={() => void addFromDevice()}
              aria-label="از مخاطبین گوشی"
              className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-transform active:scale-95"
            >
              <Smartphone size={17} />
            </button>
          )}
        </div>

        <div className="slim-scroll max-h-[50dvh] space-y-1.5 overflow-y-auto pb-2">
          {loading ? (
            <p className="py-5 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری...</p>
          ) : filtered.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-3 py-5 text-center text-[13px] font-bold text-cmuted">
              مخاطبی یافت نشد
            </p>
          ) : (
            filtered.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold">{c.name}</p>
                  <p className="truncate text-[11.5px] text-cmuted">
                    {[c.position, c.org].filter(Boolean).join(" • ")}
                    {c.mobile ? ` • ${c.mobile}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing({ mode: "edit", contact: c })}
                  aria-label={`ویرایش ${c.name}`}
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-cmuted transition-colors hover:text-cprimary"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeContact(c)}
                  aria-label={`حذف ${c.name}`}
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </Sheet>

      {editing && (
        <ContactEditSheet
          editing={editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            void load();
            onChanged();
          }}
        />
      )}
    </>
  );
}

function ContactEditSheet({
  editing,
  onClose,
  onDone,
}: {
  editing: { mode: "create" } | { mode: "edit"; contact: Contact };
  onClose: () => void;
  onDone: () => void;
}) {
  const isEdit = editing.mode === "edit";
  const [name, setName] = useState(isEdit ? editing.contact.name : "");
  const [mobile, setMobile] = useState(isEdit ? (editing.contact.mobile ?? "") : "");
  const [position, setPosition] = useState(isEdit ? (editing.contact.position ?? "") : "");
  const [org, setOrg] = useState(isEdit ? (editing.contact.org ?? "") : "");
  const [notes, setNotes] = useState(isEdit ? (editing.contact.notes ?? "") : "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      toast.error("نام مخاطب الزامی است");
      return;
    }
    setBusy(true);
    try {
      const input: ContactInput = {
        name: name.trim(),
        mobile: mobile.trim() || null,
        position: position.trim() || null,
        org: org.trim() || null,
        notes: notes.trim() || null,
      };
      if (isEdit) await updateContact((editing as { contact: Contact }).contact.id, input);
      else await createContact(input);
      toast.success(isEdit ? "مخاطب ویرایش شد" : "مخاطب ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={isEdit ? "ویرایش مخاطب" : "مخاطب جدید"}>
      <div className="space-y-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="نام و نام خانوادگی *"
          className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none focus:border-cprimary/60"
        />
        <input
          dir="ltr"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="09xxxxxxxxx"
          className="num w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-left text-[14.5px] font-bold outline-none focus:border-cprimary/60"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            placeholder="سمت"
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold outline-none focus:border-cprimary/60"
          />
          <input
            value={org}
            onChange={(e) => setOrg(e.target.value)}
            placeholder="سازمان / معاونت"
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold outline-none focus:border-cprimary/60"
          />
        </div>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="توضیحات (اختیاری)"
          className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold outline-none focus:border-cprimary/60"
        />
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void submit()}
        className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[15px] font-bold text-white transition-transform active:scale-[0.98]"
      >
        <Check size={15} aria-hidden />
        ذخیره
      </button>
    </Sheet>
  );
}
