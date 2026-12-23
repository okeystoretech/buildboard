export type Tema = "claro" | "noturno";
// A chave guarda o prefixo antigo de proposito: trocar por "buildboard:"
// faria todo mundo voltar ao tema claro no primeiro acesso depois do rename.
export const CHAVE_TEMA = "atelierflow:tema";

// Roda antes da pintura, no <head>: sem isto a tela pisca no tema errado.
export const SCRIPT_ANTI_FLASH = `try{var t=localStorage.getItem("${CHAVE_TEMA}");if(t==="noturno"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark");}catch(e){}`;
