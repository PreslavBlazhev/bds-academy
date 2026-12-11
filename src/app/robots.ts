import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const base = env().APP_URL.replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/dashboard", "/learn", "/api", "/checkout", "/cart", "/login", "/register", "/search", "/files/", "/lp/*/start", "/offers/*/start"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
