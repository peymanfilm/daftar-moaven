"use client";

// فرم مخاطب — جدایش از ContactsTab (فقط جابجایی کد)
import { useState } from "react";
import { Check, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { createContact, updateContact, type ContactInput } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Contact } from "@/lib/types";
import { toFa } from "@/lib/format";
import { isContactPickerSupported, pickDeviceContacts } from "@/lib/contact-import";
import { AdminButton, AdminDialog, AdminInput, AdminTextarea, Field } from "../ui";

export function ContactFormDialog({
  target,
  onClose,
  onDone,
}: {
  target: { mode: "create" } | { mode: "edit"; contact: Contact };
  onClose: () => void;
  onDone: () => void;
}) {
  const isEdit = target.mode === "edit";
  const [name, setName] = useState(isEdit ? target.contact.name : "");
  const [mobile, setMobile] = useState(isEdit ? (target.contact.mobile ?? "") : "");
  const [position, setPosition] = useState(isEdit ? (target.contact.position ?? "") : "");
  const [org, setOrg] = useState(isEdit ? (target.contact.org ?? "") : "");
  const [notes, setNotes] = useState(isEdit ? (target.contact.notes ?? "") : "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (name.trim().length === 0) {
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
      if (isEdit) await updateContact(target.contact.id, input);
      else await createContact(input);
      toast.success(isEdit ? "مخاطب ویرایش شد" : "مخاطب ثبت شد");
      onDone();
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
      // اولین مخاطب انتخاب‌شده در فرم قرار می‌گیرد
      const first = picked[0];
      setName(first.name);
      setMobile(first.mobile ?? "");
      if (picked.length > 1) {
        toast.info(`${toFa(picked.length - 1)} مخاطب دیگر انتخاب شد — برای ورود گروهی از «ورود از فایل» یا انتخاب دوباره استفاده کنید`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "دسترسی به مخاطبین گوشی انجام نشد");
    }
  };

  return (
    <AdminDialog open onClose={onClose} title={isEdit ? "ویرایش مخاطب" : "مخاطب جدید"} subtitle="دفترچهٔ سازمانی — مشترک وب و موبایل">
      <div className="space-y-3">
        {isContactPickerSupported() && !isEdit && (
          <AdminButton onClick={() => void addFromDevice()}>
            <Smartphone size={13} />
            انتخاب از مخاطبین گوشی
          </AdminButton>
        )}
        <Field label="نام و نام خانوادگی *">
          <AdminInput value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: علی محمدی" />
        </Field>
        <Field label="شمارهٔ موبایل (برای ارسال پیامک)">
          <AdminInput
            dir="ltr"
            className="num text-left"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="09xxxxxxxxx"
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="سمت">
            <AdminInput value={position} onChange={(e) => setPosition(e.target.value)} placeholder="مثال: رئیس اداره" />
          </Field>
          <Field label="سازمان / معاونت">
            <AdminInput value={org} onChange={(e) => setOrg(e.target.value)} placeholder="مثال: فرمانداری" />
          </Field>
        </div>
        <Field label="توضیحات (اختیاری)">
          <AdminTextarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          <Check size={14} />
          ذخیره
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
