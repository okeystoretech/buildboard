import { readFile } from "node:fs/promises";
import { caminhoDoCroqui } from "@/lib/croqui-arquivo";
import { sessaoAtual } from "@/lib/sessao";

// O croqui e o desenho da peca do cliente, e esta rota o entrega byte a byte:
// sem sessao, quem tivesse o endereco baixava a imagem. O nome e o sha256 do
// conteudo, mas endereco vaza — por e-mail, por print, pelo historico.
export async function GET(_req: Request, { params }: { params: Promise<{ arquivo: string }> }) {
  // Quem alcanca a ficha alcanca o croqui: e a mesma peca, pela mesma porta.
  // As ordens entram na lista porque a descricao de um lote leva imagem, e
  // ela mora neste mesmo cofre. Nao e porteira aberta: o nome do arquivo e o
  // sha256 do conteudo, entao nao se adivinha nem se lista — so chega aqui
  // quem ja leu o endereco num documento que alcanca.
  const s = await sessaoAtual();
  // O registro de compras entra pelo mesmo motivo das ordens: a amostra da
  // cor e foto de tecido, e mora neste mesmo cofre.
  const PORTAS = ["/ficha-tecnica", "/ordens", "/compras"];
  if (s === null || !PORTAS.some((p) => s.ferramentas.includes(p))) {
    return new Response("Não encontrado", { status: 404 });
  }

  const { arquivo } = await params;
  const caminho = caminhoDoCroqui(arquivo);
  if (caminho === null) return new Response("Não encontrado", { status: 404 });

  try {
    const bytes = await readFile(caminho);
    // A nota fiscal tambem entra como PDF; o resto do cofre e sempre webp.
    const pdf = arquivo.endsWith(".pdf");
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": pdf ? "application/pdf" : "image/webp",
        // O PDF baixa em vez de abrir na aba. Ele vem de quem usa o sistema,
        // e PDF aberto inline executa o que tiver dentro; a CSP abaixo ja
        // fecha a porta, e o attachment e a segunda tranca de graca.
        ...(pdf ? { "Content-Disposition": `attachment; filename="${arquivo}"` } : {}),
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
