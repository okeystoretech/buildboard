"use server";

import { salvarCroqui } from "@/lib/croqui-arquivo";
import { exigirEdicao } from "@/lib/sessao";

export async function enviarCroqui(
  dados: FormData,
): Promise<{ ok: true; url: string } | { ok: false; erro: string }> {
  // A guarda e a primeira linha, antes de tocar no arquivo. Ela ja esteve
  // dentro do catch: o envio que dava certo gravava no disco sem passar por
  // permissao nenhuma, e so o que falhava era barrado.
  await exigirEdicao("/ficha-tecnica");

  const arquivo = dados.get("croqui");
  if (!(arquivo instanceof File)) return { ok: false, erro: "Nenhum arquivo recebido." };
  try {
    const { url } = await salvarCroqui(new Uint8Array(await arquivo.arrayBuffer()));
    return { ok: true, url };
  } catch (e) {
    // A mensagem do sharp para arquivo corrompido nao ajuda quem esta na tela.
    return { ok: false, erro: e instanceof Error ? e.message : "Não foi possível ler a imagem." };
  }
}
