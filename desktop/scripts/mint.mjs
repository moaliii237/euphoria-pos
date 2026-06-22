// Used by Make-License.cmd (double-click). Reads the business name the user typed, signs a license
// with the vendor private key, prints it, and saves a copy to Desktop\Euphoria-Licenses\<name>.txt.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createPrivateKey, sign as edSign } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { homedir, tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
let biz = "";
try { biz = readFileSync(join(tmpdir(), "euph-biz.txt"), "utf8").replace(/﻿/g, "").trim(); } catch { /* */ }
if (!biz) { console.log("\n  No business name was entered. Run it again and type a name.\n"); process.exit(1); }

const privPem = readFileSync(join(here, "..", "vendor-keys", "private.pem"));
const privateKey = createPrivateKey(privPem);
const b64url = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const payload = { biz, iat: Date.now(), exp: 0, v: 1 };
const body = b64url(Buffer.from(JSON.stringify(payload)));
const license = `${body}.${b64url(edSign(null, Buffer.from(body), privateKey))}`;

const outDir = join(homedir(), "Desktop", "Euphoria-Licenses");
mkdirSync(outDir, { recursive: true });
const safe = (biz.replace(/[^\p{L}\p{N}_\- ]/gu, "_").trim().slice(0, 40)) || "license";
const file = join(outDir, `${safe}.txt`);
writeFileSync(file, `Business: ${biz}\r\n\r\nLicense key (give this to the shop):\r\n\r\n${license}\r\n`, "utf8");

console.log("\n  License for: " + biz + "\n");
console.log("  " + license + "\n");
console.log("  A copy was saved on your Desktop:");
console.log("  " + file + "\n");
