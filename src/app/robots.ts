import type { MetadataRoute } from "next";
import { APP_ORIGIN } from "./site/[company]/seo";

// Only the companies' public websites may be indexed; the ERP, the portal and shared offers stay out (D-089).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/site/", "/site-media/", "/site-photos/"], disallow: "/" },
    sitemap: `${APP_ORIGIN}/sitemap.xml`,
  };
}
