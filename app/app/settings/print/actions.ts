"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { printTemplate } from "@/db/schema";
import { requireArea } from "@/lib/auth";

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB letterhead cap (kept small so the DB/backup stays lean)
const DOC_TYPES = ["invoice", "delivery"];
// Raster only. SVG is excluded on purpose: an SVG can carry scripts, and we never want untrusted
// markup near the document. PNG/JPG/WebP render as inert images.
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];

/** Upload (or replace) the letterhead image for a document type. Stored as a base64 data URL in the
 *  DB so it travels with the backup and needs no file paths. */
export async function uploadTemplate(formData: FormData) {
  await requireArea("settings");
  const docType = String(formData.get("docType") || "");
  if (!DOC_TYPES.includes(docType)) redirect("/settings/print?error=type");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect("/settings/print?error=file");
  if (!ALLOWED_TYPES.includes(file.type)) redirect("/settings/print?error=image");
  if (file.size > MAX_BYTES) redirect("/settings/print?error=size");

  const dataUrl = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  const db = await getDb();
  const [ex] = await db.select({ id: printTemplate.id }).from(printTemplate).where(eq(printTemplate.docType, docType));
  if (ex) await db.update(printTemplate).set({ imageData: dataUrl, mimeType: file.type, enabled: true, updatedAt: new Date() }).where(eq(printTemplate.id, ex.id));
  else await db.insert(printTemplate).values({ docType, imageData: dataUrl, mimeType: file.type });
  revalidatePath("/settings/print");
  redirect("/settings/print");
}

/** Toggle a letterhead on/off and set the top/bottom margins (mm) that clear its header/footer. */
export async function setTemplatePrefs(formData: FormData) {
  await requireArea("settings");
  const docType = String(formData.get("docType") || "");
  if (!DOC_TYPES.includes(docType)) redirect("/settings/print");
  const enabled = formData.get("enabled") === "on";
  const clamp = (v: unknown) => Math.max(0, Math.min(120, Math.round(Number(v) || 0)));
  const db = await getDb();
  await db.update(printTemplate)
    .set({ enabled, topMm: clamp(formData.get("topMm")), bottomMm: clamp(formData.get("bottomMm")) })
    .where(eq(printTemplate.docType, docType));
  revalidatePath("/settings/print");
  redirect("/settings/print");
}

export async function removeTemplate(formData: FormData) {
  await requireArea("settings");
  const docType = String(formData.get("docType") || "");
  const db = await getDb();
  await db.delete(printTemplate).where(eq(printTemplate.docType, docType));
  revalidatePath("/settings/print");
  redirect("/settings/print");
}
