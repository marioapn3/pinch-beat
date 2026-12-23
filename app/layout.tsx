import type { ReactNode } from "react";
import { Chakra_Petch, Orbitron } from "next/font/google";
import "./globals.css";

const display = Orbitron({ subsets: ["latin"], variable: "--display" });
const body = Chakra_Petch({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--body" });

export const metadata = { title: "Pinch Beat", description: "Rhythm game satu tangan lewat webcam" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
