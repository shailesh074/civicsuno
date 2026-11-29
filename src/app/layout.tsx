import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari, Noto_Sans_Kannada } from "next/font/google";
import { AppProvider } from "@/components/layout/AppProvider";
import { Header } from "@/components/layout/Header";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const kannada = Noto_Sans_Kannada({ variable: "--font-kannada", subsets: ["kannada"], weight: ["400", "500", "600", "700"] });
const devanagari = Noto_Sans_Devanagari({
  variable: "--font-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "CivicSuno · Report civic problems by voice",
  description:
    "CivicSuno by Bharatverse: a voice-first, multilingual civic grievance assistant for Bengaluru. Speak in Kannada, Hindi or English — no complicated forms.",
};

export const viewport: Viewport = {
  themeColor: "#F8FAFC",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="kn" className={`${inter.variable} ${kannada.variable} ${devanagari.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <AppProvider>
          <Header />
          <main className="flex flex-1 flex-col">{children}</main>
          <footer className="border-t border-line/70 py-6 text-center text-xs text-muted">
            CivicSuno is a hackathon prototype by Bharatverse. It does not submit complaints to BBMP or any government
            body.
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
