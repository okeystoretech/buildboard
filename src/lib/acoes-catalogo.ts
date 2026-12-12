"use server";

import { excluirLinhaCatalogo, gravarLinhaCatalogo, lerCatalogo } from "@/lib/catalogo-db";
import { exigirEdicao, exigirExclusao, exigirFerramenta } from "@/lib/sessao";

// O catalogo nao mora numa pagina: a gaveta o pede enquanto a ficha esta
// aberta, e volta a pedir depois de cada edicao. Por isso leitura tambem e
// Server Action, e nao props da pagina — a ficha nao carrega 664 linhas que
// talvez ninguem abra.
export async function carregarCatalogo(vistaId: string) {
  await exigirFerramenta("/ficha-tecnica");
  return lerCatalogo(vistaId);
}

export async function salvarLinhaCatalogo(vistaId: string, id: string | null, valores: unknown) {
  await exigirEdicao("/ficha-tecnica");
  return gravarLinhaCatalogo(vistaId, id, valores);
}

export async function apagarLinhaCatalogo(vistaId: string, id: string) {
  await exigirExclusao("/ficha-tecnica");
  return excluirLinhaCatalogo(vistaId, id);
}
