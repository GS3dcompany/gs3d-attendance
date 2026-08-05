import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/attendance/theme-provider";
import PwaProvider from "@/components/pwa/pwa-provider";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "GS3D Printing — Attendance System",
  description:
    "Enterprise selfie-based attendance management for GS3D Printing with liveness detection, geo-tracking, reports, and role-based access.",
  keywords: ["GS3D Printing", "attendance system", "selfie attendance", "liveness", "enterprise HR"],
  authors: [{ name: "GS3D Printing" }],
  manifest: "/manifest.webmanifest",
  icons: { icon: "/logo.jpeg", apple: "/icon-192.png" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "GS3D Attendance" },
};

export const viewport: Viewport = {
  themeColor: "#0891b2",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}>
        <ThemeProvider>
          {children}
          <SonnerToaster position="top-center" richColors closeButton toastOptions={{ duration: 4000 }} />
        </ThemeProvider>
        <PwaProvider />
      </body>
    </html>
  );
}
