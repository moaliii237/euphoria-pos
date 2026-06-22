import { redirect } from "next/navigation";
import { getSaleItems, listCustomers, listSuppliersSimple } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { InvoiceEditor } from "./InvoiceEditor";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage() {
  if (!can((await getSession())?.role, "sales")) redirect("/");
  const items = await getSaleItems();
  const customers = (await listCustomers()).map((c) => ({
    id: c.id,
    label: [c.firstName, c.lastName].filter(Boolean).join(" ") || c.phone,
    isB2B: Boolean(c.economicCode || c.nationalId),
  }));
  const suppliers = await listSuppliersSimple();

  return (
    <>
      <h1 className="page-title">فاکتور جدید</h1>
      <p className="page-sub">کالا را اضافه کنید، متراژ را وارد کنید، سری تولید را انتخاب کنید، و ثبت کنید.</p>
      <InvoiceEditor items={items} customers={customers} suppliers={suppliers} />
    </>
  );
}
