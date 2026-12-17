import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge nao conhece a escala de fonte do projeto. Sem esta lista ele
// le "text-label-lg" como COR, acha que briga com "text-primary-container" e
// descarta a cor — o item ativo do menu saiu invisivel por causa disso.
// scripts/checks/cn.ts guarda a lista contra o tailwind.config.ts.
export const TAMANHOS_DE_FONTE = [
  "display-lg",
  "display-lg-mobile",
  "headline-lg",
  "headline-md",
  "title-md",
  "body-md",
  "body-sm",
  "label-lg",
  "label-sm",
  "mono-md",
  "mono-sm",
];

const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: TAMANHOS_DE_FONTE }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
