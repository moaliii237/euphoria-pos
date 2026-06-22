// SMS sender, swappable like the Moadian adapter. Default is a stub (offline) until a
// Kavenegar key is set. Everything imports getSms() and never knows which path is active.

export interface SmsResult { ok: boolean; status: "sent" | "stub" | "failed"; message?: string }
export interface SmsAdapter { send(phone: string, body: string): Promise<SmsResult> }

class StubSms implements SmsAdapter {
  async send(): Promise<SmsResult> {
    return { ok: true, status: "stub", message: "حالت آزمایشی: پیامک واقعی ارسال نشد. برای ارسال واقعی کلید کاوه‌نگار را تنظیم کنید." };
  }
}

class KavenegarSms implements SmsAdapter {
  constructor(private apiKey: string, private sender?: string) {}
  async send(phone: string, body: string): Promise<SmsResult> {
    try {
      const url = `https://api.kavenegar.com/v1/${this.apiKey}/sms/send.json`;
      const params = new URLSearchParams({ receptor: phone, message: body, ...(this.sender ? { sender: this.sender } : {}) });
      const res = await fetch(`${url}?${params.toString()}`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { return?: { status?: number; message?: string } };
      if (res.ok && data.return?.status === 200) return { ok: true, status: "sent" };
      return { ok: false, status: "failed", message: data.return?.message ?? res.statusText };
    } catch (e) {
      return { ok: false, status: "failed", message: (e as Error).message };
    }
  }
}

export function getSms(): SmsAdapter {
  const key = process.env.KAVENEGAR_API_KEY;
  if (process.env.SMS_MODE === "kavenegar" && key) return new KavenegarSms(key, process.env.KAVENEGAR_SENDER);
  return new StubSms();
}

/** The Persian birthday greeting sent to customers. */
export function birthdayMessage(name: string): string {
  return `${name} عزیز، تولدتان مبارک! فروشگاه کاشی و سرامیک Euphoria این روز خاص را به شما تبریک می‌گوید و برایتان سالی پر از شادی آرزومند است.`;
}

/** Build a wa.me link so the owner can also send via WhatsApp from their phone. */
export function whatsappLink(phone: string, body: string): string {
  let p = phone.replace(/[^0-9]/g, "");
  if (p.startsWith("0")) p = "98" + p.slice(1);
  return `https://wa.me/${p}?text=${encodeURIComponent(body)}`;
}
