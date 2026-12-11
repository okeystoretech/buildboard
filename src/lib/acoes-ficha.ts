"use server";

import { revalidatePath } from "next/cache";
import { gravarFicha, type Resultado } from "@/lib/ficha-db";

// Fronteira fina de proposito: a validacao e a gravacao vivem em gravarFicha,
// que o portao do banco consegue chamar direto. Aqui fica so o que depende do
// Next, que script nenhum consegue exercitar.
export async function salvarFicha(entrada: unknown, referenciaOriginal: string | null): Promise<Resultado> {
  const r = await gravarFicha(entrada, referenciaOriginal);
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
