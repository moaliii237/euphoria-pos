import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { ImportClient } from "./ImportClient";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  if (!can((await getSession())?.role, "products")) redirect("/");
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">ورود موجودی از CSV</h1>
          <p className="page-sub">لیست کالاها و موجودی را از فایل اکسل/CSV وارد کنید. سیستم آن را به فرمت انبار تبدیل می‌کند.</p>
        </div>
        <Link href="/products" className="btn right">بازگشت</Link>
      </div>
      <ImportClient />
    </>
  );
}
