import { getBirthdays } from "@/lib/queries";
import { whatsappLink, birthdayMessage } from "@/lib/sms";
import { sendBirthday } from "./actions";
import { IconGift } from "../_components/icons";

export const dynamic = "force-dynamic";

const JM_SHORT = ["فرو", "ارد", "خرد", "تیر", "مرد", "شهر", "مهر", "آبا", "آذر", "دی", "بهم", "اسف"];

export default async function BirthdaysPage() {
  const { today, month, todayLabel } = await getBirthdays();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title"><span className="accent">تولدها</span></h1>
          <p className="page-sub">امروز: {todayLabel}. به مشتریان در روز تولدشان پیام تبریک بفرستید.</p>
        </div>
      </div>

      {/* today's birthdays */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-title" style={{ marginBottom: 12 }}><IconGift size={18} /> تولد امروز</div>
        {today.length === 0 ? (
          <p className="muted">امروز کسی تولد ندارد.</p>
        ) : (
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            {today.map((b) => (
              <div key={b.id} className="card" style={{ background: "var(--gold-soft)", borderColor: "#e7d3a0" }}>
                <div style={{ fontWeight: 800, fontSize: 16 }}>{b.name} {b.age ? `(${b.age} سال)` : ""}</div>
                <div className="num muted" style={{ fontSize: 13, marginBottom: 10 }}>{b.phone}</div>
                <div className="row">
                  <form action={sendBirthday}>
                    <input type="hidden" name="customerId" value={b.id} />
                    <button className="btn btn-gold" type="submit">{b.sent ? "ارسال مجدد" : "ارسال پیامک تبریک"}</button>
                  </form>
                  <a className="btn" href={whatsappLink(b.phone, birthdayMessage(b.name))} target="_blank" rel="noreferrer">واتساپ</a>
                </div>
                {b.sent && <div className="chip own" style={{ marginTop: 8 }}>قبلا ارسال شده</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* this month */}
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="section-title" style={{ padding: "14px 18px" }}><IconGift size={18} /> تولدهای این ماه</div>
        {month.length === 0 ? (
          <p className="muted" style={{ padding: "0 18px 18px" }}>این ماه تولدی ثبت نشده.</p>
        ) : (
          <table className="table">
            <thead><tr><th>مشتری</th><th>روز</th><th>سن</th><th>تلفن</th><th>وضعیت</th><th></th></tr></thead>
            <tbody>
              {month.map((b) => (
                <tr key={b.id} style={b.isToday ? { background: "var(--gold-soft)" } : undefined}>
                  <td>{b.name}{b.isToday && <span className="chip own" style={{ marginInlineStart: 8 }}>امروز</span>}</td>
                  <td className="num">{b.jd} {JM_SHORT[b.jm - 1]}</td>
                  <td className="num">{b.age ?? "-"}</td>
                  <td className="num">{b.phone}</td>
                  <td>{b.sent ? <span className="chip">ارسال شده</span> : <span className="muted">-</span>}</td>
                  <td>
                    <div className="row">
                      <form action={sendBirthday}><input type="hidden" name="customerId" value={b.id} />
                        <button className="btn" type="submit">پیامک</button></form>
                      <a className="btn" href={whatsappLink(b.phone, birthdayMessage(b.name))} target="_blank" rel="noreferrer">واتساپ</a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
