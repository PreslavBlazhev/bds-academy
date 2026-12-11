import type { NextConfig } from "next";

// Сигурностните заглавки (CSP с nonce, HSTS и др.) се задават в src/proxy.ts.
const nextConfig: NextConfig = {
  // Приложението е силно персонализирано (сесии, достъп до курсове), затова използваме
  // класическия динамичен модел вместо Cache Components. Виж .local-review/DECISIONS.md.
  cacheComponents: false,
  poweredByHeader: false,
  // Отделна папка за изолирания E2E сървър (виж scripts/e2e-server.mjs)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  serverExternalPackages: ["@node-rs/argon2", "@prisma/client", "pdf-lib", "@pdf-lib/fontkit", "qrcode", "nodemailer"],
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
