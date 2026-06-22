import type { Metadata } from "next";
import "./globals.css";
import { Shell } from "./_components/Shell";

export const metadata: Metadata = {
  title: "سامانه فروش کاشی و سرامیک",
  description: "نرم افزار فروش و فاکتور کاشی و سرامیک",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // dir="rtl" + lang="fa" is the foundation of the whole RTL UI.
  return (
    <html lang="fa" dir="rtl">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
