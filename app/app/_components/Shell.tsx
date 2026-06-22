import { NavLink } from "./NavLink";
import { LogoMark } from "./Logo";
import { IconDashboard, IconInvoice, IconTile, IconUsers, IconChart, IconTruck, IconGift, IconGear } from "./icons";
import { getSession } from "@/lib/auth";
import { can, ROLE_LABEL } from "@/lib/auth-core";
import { logout } from "../login/actions";

// The app frame: a fixed RTL sidebar + page content. When nobody is logged in (e.g. the
// login page), it renders the children plainly with no sidebar.
export async function Shell({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) return <div className="login-shell">{children}</div>;
  const role = session.role;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <LogoMark size={46} tone="paper" />
          <div className="name">EUPHORIA<small>کاشی و سرامیک</small></div>
        </div>
        <NavLink href="/" label="داشبورد" icon={<IconDashboard size={20} />} />
        {can(role, "sales") && <NavLink href="/invoices/new" label="فاکتور جدید" icon={<IconInvoice size={20} />} />}
        {can(role, "products") && <NavLink href="/products" label="کالاها" icon={<IconTile size={20} />} />}
        {can(role, "customers") && <NavLink href="/customers" label="مشتریان" icon={<IconUsers size={20} />} />}
        {can(role, "birthdays") && <NavLink href="/birthdays" label="تولدها" icon={<IconGift size={20} />} />}
        {can(role, "suppliers") && <NavLink href="/suppliers" label="تأمین‌کنندگان" icon={<IconTruck size={20} />} />}
        {can(role, "reports") && <NavLink href="/suppliers/payables" label="حساب تأمین‌کنندگان" icon={<IconTruck size={20} />} />}
        {can(role, "reports") && <NavLink href="/reports" label="گزارش‌ها" icon={<IconChart size={20} />} />}
        {can(role, "users") && <NavLink href="/users" label="کاربران" icon={<IconUsers size={20} />} />}
        {can(role, "settings") && <NavLink href="/settings" label="تنظیمات" icon={<IconGear size={20} />} />}
        <div className="spacer" />
        <div className="userbox">
          <div className="uname">{session.name}</div>
          <div className="urole">{ROLE_LABEL[role] ?? role}</div>
          <form action={logout}><button className="btn btn-logout" type="submit">خروج از حساب</button></form>
        </div>
        <div className="foot"><span className="dot" /> سامانه مودیان: حالت آزمایشی</div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
