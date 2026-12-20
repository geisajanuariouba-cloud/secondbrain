import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppFrame } from "@/components/layout/app-frame";
import { ThemeProvider } from "@/components/theme-provider";
import { CloudSyncProvider } from "@/components/cloud-sync-provider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Second Brain — Livia",
  description: "Um espaço pessoal para organizar estudos, rotina e vida.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#101723" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased`}>
        <ThemeProvider>
          <CloudSyncProvider>
            <AppFrame>{children}</AppFrame>
          </CloudSyncProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
