"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <h2>خطای غیرمنتظره</h2>
        <button onClick={() => reset()}>تلاش مجدد</button>
      </body>
    </html>
  );
}
