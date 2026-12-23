import { createLucideIcon } from "lucide-react";

// O shield-arrow-right-enter do Lucide (licenca ISC), desenhado aqui com o
// createLucideIcon da propria biblioteca: a lucide-react 1.89.0 instalada
// ainda nao o traz.
// shortcut: copia do desenho oficial; troque pelo import de "lucide-react"
// quando a versao instalada tiver o ShieldArrowRightEnter.
export const ShieldArrowRightEnter = createLucideIcon("shield-arrow-right-enter", [
  ["path", { d: "M4 12h8", key: "enter-1" }],
  [
    "path",
    {
      d: "M4 8V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1v7c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01c-3.231-1.116-6.06-2.868-7.17-5.927",
      key: "enter-2",
    },
  ],
  ["path", { d: "m9 15 3-3-3-3", key: "enter-3" }],
]);
