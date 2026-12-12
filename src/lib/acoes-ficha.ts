"use server";

import { revalidatePath } from "next/cache";
import { excluirFicha as excluir, gravarFicha, moverFicha as mover, type Resultado } from "@/lib/ficha-db";
import { exigirEdicao, exigirExclusao } from "@/lib/sessao";

// Fronteira fina de proposito: a validacao e a gravacao vivem em gravarFicha,
// que o portao do banco consegue chamar direto. Aqui fica so o que depende do
// Next, que script nenhum consegue exercitar.
export async function salvarFicha(
  entrada: unknown,
  referenciaOriginal: string | null,
  pastaId: string | null,
): Promise<Resultado> {
  await exigirEdicao("/ficha-tecnica");
  const r = await gravarFicha(entrada, referenciaOriginal, pastaId);
  if (r.ok) {
    revalidatePath("/ficha-tecnica");
    revalidatePath(`/ficha-tecnica/${r.referencia}`);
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
export async function apagarFicha(referencia: string): Promise<Resultado> {
  await exigirExclusao("/ficha-tecnica");
  const r = await excluir(referencia);
  if (r.ok) {
    revalidatePath("/ficha-tecnica", "layout");
    revalidatePath(`/ficha-tecnica/${referencia}`);
  }
  return r;
}
