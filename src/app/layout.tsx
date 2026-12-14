import type { Metadata, Viewport } from "next";
import { DM_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { PwaRegister } from "@/components/ui/PwaRegister";
import { CityBackdrop } from "@/components/layout/CityBackdrop";
import { ZenCelebrationOverlay } from "@/components/ui/ZenCelebrationOverlay";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Snaapy — Personal Life Organizer",
    template: "%s | Snaapy",
  },
  description:
    "Personal Life Organizer untuk belajar, keuangan harian, dan rencana harian/mingguan.",
  applicationName: "Snaapy",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Snaapy",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A0807",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${dmSans.variable} ${playfair.variable}`}>
      <body className="antialiased text-stone-100 selection:bg-amber-500/25 selection:text-amber-100">
        <CityBackdrop />
        <div aria-hidden="true" className="film-grain-overlay" />
        <div className="relative z-10">
          <PwaRegister />
          <ZenCelebrationOverlay />
          <ToastProvider>{children}</ToastProvider>
        </div>
      </body>
    </html>
  );
}
