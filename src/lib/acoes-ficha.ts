"use server";

import { revalidatePath } from "next/cache";
import { excluirFicha as excluir, gravarFicha, historicoDaFicha, moverFicha as mover, type Resultado } from "@/lib/ficha-db";
import { autorizarExclusao, exigirEdicao, exigirFerramenta } from "@/lib/sessao";
import type { AbaFicha } from "@/lib/ficha";

// Fronteira fina de proposito: a validacao e a gravacao vivem em gravarFicha,
// que o portao do banco consegue chamar direto. Aqui fica so o que depende do
// Next, que script nenhum consegue exercitar.
export async function salvarFicha(
  entrada: unknown,
  referenciaOriginal: string | null,
  pastaId: string | null,
): Promise<Resultado> {
  const sessao = await exigirEdicao("/ficha-tecnica");
  // As abas desta pessoa vao junto: e o que impede a ficha inteira, que a
  // tela manda de volta a cada Salvar, de regravar as abas que ela nao tem.
  const r = await gravarFicha(entrada, referenciaOriginal, pastaId, sessao.abas as AbaFicha[], sessao.usuario.id);
  if (r.ok) {
    // layout: trocar a colecao tira a ficha de uma pasta e poe em outra.
    revalidatePath("/ficha-tecnica", "layout");
    revalidatePath(`/ficha-tecnica/${r.referencia}`);
    // A ficha nova abre um lote no quadro: sem isto o card so aparece no
    // proximo recarregamento inteiro da pagina de ordens.
    if (referenciaOriginal === null) revalidatePath("/ordens");
    // Renomear a referencia deixa a rota antiga servindo o que nao existe mais.
    if (referenciaOriginal !== null && referenciaOriginal !== r.referencia) {
      revalidatePath(`/ficha-tecnica/${referenciaOriginal}`);
    }
  }
  return r;
}

export async function moverFichaDePasta(referencia: string, pastaId: string): Promise<Resultado> {
  await exigirEdicao("/ficha-tecnica");
  const r = await mover(referencia, pastaId);
  if (r.ok) {
    // A ficha sai de uma lista e entra na outra, e a folha muda de cor: as
    // duas paginas de pasta e a propria ficha ficam velhas.
    revalidatePath("/ficha-tecnica", "layout");
    revalidatePath(`/ficha-tecnica/${referencia}`);
  }
  return r;
}

// Apaga de verdade, com os tecidos, as medidas e os passos por cascade. O
// arquivo do croqui fica em disco: o nome e o sha256 do conteudo, entao ele
// pode estar servindo outra ficha que anexou a mesma imagem.
export async function apagarFicha(referencia: string, senha: unknown): Promise<Resultado> {
  const a = await autorizarExclusao("/ficha-tecnica", senha);
  if (!a.ok) return a;
  const r = await excluir(referencia);
  if (r.ok) {
    revalidatePath("/ficha-tecnica", "layout");
    revalidatePath(`/ficha-tecnica/${referencia}`);
  }
  return r;
}

/**
 * O historico da liberacao, lido quando o dialogo abre. Leitura, entao basta
 * alcancar as fichas: ver quem mudou a data nao e mudar a data.
 */
export async function lerHistoricoFicha(referencia: unknown) {
  await exigirFerramenta("/ficha-tecnica");
  if (typeof referencia !== "string" || referencia === "") return [];
  return historicoDaFicha(referencia);
}
