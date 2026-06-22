// Mint a license for one business. You (the vendor) run this with your secret private key.
//   node scripts/make-license.mjs "نام فروشگاه"            -> a license that never expires
//   node scripts/make-license.mjs "نام فروشگاه" --days 365 -> expires in 365 days
// Give the printed license string to that business to activate their copy.
import { readFileSync } from "node:fs";
import { createPrivateKey, sign as edSign } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const args = process.argv.slice(2);
const biz = args.find((a) => !a.startsWith("--"));
if (!biz) { console.error('Usage: node scripts/make-license.mjs "Business Name" [--days N]'); process.exit(1); }
const daysIdx = args.indexOf("--days");
const days = daysIdx >= 0 ? Number(args[daysIdx + 1]) : 0;

const here = dirname(fileURLToPath(import.meta.url));
const privPem = readFileSync(join(here, "..", "vendor-keys", "private.pem"));
const privateKey = createPrivateKey(privPem);

const b64url = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const payload = { biz, iat: Date.now(), exp: days > 0 ? Date.now() + days * 86400000 : 0, v: 1 };
const body = b64url(Buffer.from(JSON.stringify(payload)));
const sig = b64url(edSign(null, Buffer.from(body), privateKey));
const license = `${body}.${sig}`;

console.log(`\nLicense for: ${biz}${days > 0 ? `  (expires in ${days} days)` : "  (no expiry)"}`);
console.log("\n" + license + "\n");
