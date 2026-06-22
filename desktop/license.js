// Offline license check. A license is `<payload>.<signature>` where payload is base64url JSON
// ({ biz, iat, exp, v }) and signature is an Ed25519 signature of the payload made with the vendor's
// PRIVATE key. The app verifies it with the embedded PUBLIC key, no internet, and nobody can forge
// a key without the private key. Optional exp (epoch ms; 0 = never) supports time-limited licenses.

const crypto = require("node:crypto");

// Vendor PUBLIC key (safe to ship). The matching private key is kept secret and mints licenses.
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAxw/Zh1yNrydbmz/znJZHBtDdgX2+h62tJ2yr1YR2m5M=
-----END PUBLIC KEY-----`;

function b64urlToBuf(s) { return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64"); }

/** Verify a license string. Returns { ok, payload?, reason? }. */
function verifyLicense(license) {
  if (!license || typeof license !== "string") return { ok: false, reason: "missing" };
  const [body, sig] = license.trim().split(".");
  if (!body || !sig) return { ok: false, reason: "format" };
  let signatureOk = false;
  try {
    signatureOk = crypto.verify(null, Buffer.from(body), PUBLIC_KEY, b64urlToBuf(sig));
  } catch { return { ok: false, reason: "format" }; }
  if (!signatureOk) return { ok: false, reason: "invalid" };

  let payload;
  try { payload = JSON.parse(b64urlToBuf(body).toString("utf8")); } catch { return { ok: false, reason: "format" }; }
  if (payload.exp && Date.now() > payload.exp) return { ok: false, reason: "expired", payload };
  return { ok: true, payload };
}

module.exports = { verifyLicense, PUBLIC_KEY };
