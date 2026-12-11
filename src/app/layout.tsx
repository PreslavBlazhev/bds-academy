import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getSettings } from "@/services/settings";
import { mediaUrl } from "@/lib/media";

export async function generateMetadata(): Promise<Metadata> {
  const [seo, site] = await Promise.all([getSettings("seo"), getSettings("site")]);
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const og = mediaUrl(seo.ogImageKey);
  return {
    metadataBase: new URL(base),
    title: { default: seo.defaultTitle, template: seo.titleTemplate },
    description: seo.defaultDescription,
    applicationName: site.name,
    openGraph: { siteName: site.name, locale: "bg_BG", type: "website", ...(og ? { images: [og] } : {}) },
    icons: site.faviconKey && mediaUrl(site.faviconKey) ? { icon: mediaUrl(site.faviconKey)! } : undefined,
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bg">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
