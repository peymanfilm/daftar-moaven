// انواع مشترک لایهٔ داده که در types.ts اصلی جا دارند — برای جلوگیری از چرخهٔ import
// این فایل فقط type خالص است (بدون وابستگی اجرایی).

export interface ContactInput {
  name: string;
  mobile?: string | null;
  position?: string | null;
  org?: string | null;
  notes?: string | null;
}
