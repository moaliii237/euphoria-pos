import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite ships WASM + a worker; keep it external so Next does not try to bundle it.
  serverExternalPackages: ["@electric-sql/pglite"],
  // "standalone" emits a self-contained server (.next/standalone/server.js) with only the
  // node_modules it actually needs. This is what the desktop (Electron) build runs as a child
  // process. The PGlite package (WASM + data files) is force-included so it survives tracing.
  output: "standalone",
  outputFileTracingIncludes: {
    "*": ["./node_modules/@electric-sql/pglite/dist/**"],
  },
  experimental: {
    // Network mode: other shop PCs reach the app by the main PC's LAN IP. A direct connection is
    // same-origin (Origin host == Host) so server actions already pass; these extra entries cover
    // localhost and any .local (mDNS) hostname. The app is LAN-only, never exposed to the internet.
    serverActions: {
      allowedOrigins: ["localhost", "127.0.0.1", "*.local"],
    },
  },
};

export default nextConfig;
