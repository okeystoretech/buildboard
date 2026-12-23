import type { Metadata } from "next";
import type { ReactNode } from "react";
import { classesDeFonte } from "@/lib/fonts";
import { SCRIPT_ANTI_FLASH } from "@/lib/tema";
import "./globals.css";

export const metadata: Metadata = {
  title: "Build.Board",
  description: "Gestão de produção para confecção de moda feminina.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={classesDeFonte} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_ANTI_FLASH }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
