// Run ONCE to create your vendor signing keys. The PRIVATE key stays secret on your machine and is
// the only thing that can mint valid licenses. The PUBLIC key gets embedded in the app so it can
// verify licenses offline. Never ship or share the private key.
//   node scripts/gen-vendor-keys.mjs
import { generateKeyPairSync } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, "..", "vendor-keys");
mkdirSync(dir, { recursive: true });
const privPath = join(dir, "private.pem");
if (existsSync(privPath)) { console.error("private.pem already exists, refusing to overwrite. Delete it first if you really mean to."); process.exit(1); }

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const privPem = privateKey.export({ type: "pkcs8", format: "pem" });
const pubPem = publicKey.export({ type: "spki", format: "pem" });

writeFileSync(privPath, privPem, { mode: 0o600 });
writeFileSync(join(dir, "public.pem"), pubPem);

console.log("Wrote vendor-keys/private.pem (KEEP SECRET) and vendor-keys/public.pem");
console.log("\n--- PUBLIC KEY (embed this in desktop/license.js) ---\n");
console.log(pubPem);
