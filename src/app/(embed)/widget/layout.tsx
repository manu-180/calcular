import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "@/app/(ar)/globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "optional" });

export const metadata: Metadata = {
  metadataBase: new URL("https://calcular.ar"),
  title: "Escalas de convenios · CalculAR",
  robots: { index: false, follow: true },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Layout raíz propio: el widget va dentro de la web de un estudio, sin header, footer, AdSense ni cookies.
export default function LayoutWidget({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={geist.variable}>
      <body className="bg-transparent font-sans antialiased">{children}</body>
    </html>
  );
}
