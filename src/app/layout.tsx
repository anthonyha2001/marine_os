import type { Metadata, Viewport } from "next";
import { EnterKeys } from "@/components/enter-keys";
import { Geist_Mono, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Marine OS",
  description: "Operating system for Xpert Marine and Eliche Radice",
  applicationName: "Marine OS",
  icons: {
    icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  // Opened from the iPhone / iPad home screen: full screen, like an app.
  appleWebApp: { capable: true, title: "Marine OS", statusBarStyle: "default" },
};

const THEME_SCRIPT = `try{var p=location.pathname;if(/^\\/(c\\/|select-company)/.test(p)){var t=localStorage.getItem("marine.theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";if(localStorage.getItem("marine.density")==="compact")document.documentElement.dataset.density="compact"}}catch(e){}`;

export const viewport: Viewport = {
  themeColor: "#0b1f3a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Before paint: the staff workspace's appearance (light / dark / system). Public site and portal stay light. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans text-[14px]">
        {children}
        <EnterKeys />
      </body>
    </html>
  );
}
