import { readFile } from "node:fs/promises";
import { caminhoDoCroqui } from "@/lib/croqui-arquivo";

// shortcut: rota sem autenticacao, porque o sistema ainda nao tem login.
// O nome e o sha256 do conteudo, entao nao da para adivinhar o croqui de
// outra peca, mas quem tiver o endereco le. Exigir sessao quando houver uma.
export async function GET(_req: Request, { params }: { params: Promise<{ arquivo: string }> }) {
  const { arquivo } = await params;
  const caminho = caminhoDoCroqui(arquivo);
  if (caminho === null) return new Response("Não encontrado", { status: 404 });

  try {
    const bytes = await readFile(caminho);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/webp",
        // Endereco derivado do conteudo: o arquivo daquele nome nunca muda.
        // private porque o croqui e da peca do cliente, nao de cache publico.
        "Cache-Control": "private, max-age=31536000, immutable",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Não encontrado", { status: 404 });
  }
}
