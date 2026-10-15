import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "مدیریت زمان مدیران | معاونت اجرایی",
  description:
    "سامانه مدیریت جلسات و تقویم هوشمند معاونت — برنامه‌ریزی هوشمند، بهره‌وری بیشتر",
  manifest: "/manifest.webmanifest",
  applicationName: "زمان مدیران",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "زمان مدیران",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#040d1d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" className="dark" suppressHydrationWarning>
      <body className="antialiased bg-cbg-deep text-ctext">
        {children}
        {/* toastOptions: صفر سایه روی توست‌ها (الزام طراحی تخت) */}
        <Toaster
          position="top-center"
          dir="rtl"
          richColors
          closeButton
          toastOptions={{ style: { boxShadow: "none" } }}
        />
      </body>
    </html>
  );
}
