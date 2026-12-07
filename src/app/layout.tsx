import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import "./globals.css";

const heebo = Heebo({ variable: "--font-heebo", subsets: ["hebrew", "latin"] });

export const metadata: Metadata = {
  title: "סיכום משמרת",
  description: "סיכום משמרת, סטטוס בוקר והזמנות מספקים",
  appleWebApp: { capable: true, title: "משמרת", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#b91c1c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-stone-50 text-stone-900">
        <main className="mx-auto w-full max-w-md flex-1 p-5">{children}</main>
      </body>
    </html>
  );
}
