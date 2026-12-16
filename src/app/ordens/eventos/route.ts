import { ouvirQuadro } from "@/lib/avisos-ordens";
import { sessaoAtual } from "@/lib/sessao";

// Fora de (app): aquele grupo tem layout de pagina, e isto nao e pagina — e
// a mesma vizinhanca de /croqui/[arquivo], que tambem e rota de servir.
//
// Sem `export const dynamic`: este projeto roda com cacheComponents, que
// recusa a chave — e a rota ja e dinamica por ler o cookie da sessao.

// De quanto em quanto tempo sai o batimento. Vinte segundos porque proxy e
// balanceador costumam cortar conexao parada a partir de trinta: sem isto a
// aba reconectaria sozinha a cada minuto, e a cada reconexao a rota custa
// uma consulta de sessao.
const BATIMENTO = 20_000;

/**
 * A conexao aberta que avisa a aba quando o quadro muda.
 *
 * Server-Sent Events e nao WebSocket: o trafego e de mao unica — o servidor
 * avisa, a aba busca o quadro pela rota normal. WebSocket traria aperto de
 * mao proprio, enquadramento e reconexao escrita a mao para o mesmo efeito.
 *
 * O que vai no fio e so qual quadro mudou — `*` quando a mudanca alcanca
 * todos. Quem le o quadro continua sendo a pagina, com a sessao da pessoa:
 * mandar os lotes por aqui seria uma segunda porta para os dados, com
 * permissao propria a conferir.
 *
 * A peneira e da aba e nao da rota: a rota teria de saber que quadro cada
 * conexao esta vendo, e a aba troca de quadro sem reabrir conexao nenhuma.
 */
export async function GET(req: Request) {
  // Mesma porta das Server Actions do quadro: quem nao alcanca /ordens nao
  // fica sabendo quando ele muda.
  const s = await sessaoAtual();
  if (s === null || !s.ferramentas.includes("/ordens")) {
    return new Response("Não encontrado", { status: 404 });
  }

  const fluxo = new ReadableStream<Uint8Array>({
    start(controlador) {
      const texto = new TextEncoder();
      let vivo = true;
      const mandar = (linha: string) => {
        if (!vivo) return;
        try {
          controlador.enqueue(texto.encode(linha));
        } catch {
          // Conexao ja fechada do outro lado: desligar aqui evita o erro
          // voltar a cada batimento.
          desligar();
        }
      };

      // Comentario SSE (linha iniciada por dois-pontos): o navegador ignora,
      // e o que estiver no caminho ve a conexao viva.
      const relogio = setInterval(() => mandar(": batimento\n\n"), BATIMENTO);
      const parar = ouvirQuadro((quadro) => mandar(`event: mudou\ndata: ${quadro ?? "*"}\n\n`));

      function desligar() {
        if (!vivo) return;
        vivo = false;
        clearInterval(relogio);
        parar();
        req.signal.removeEventListener("abort", desligar);
        try {
          controlador.close();
        } catch {
          // Ja fechada pelo navegador.
        }
      }

      // Aba fechada, recarregada ou navegada para longe: sem isto o ouvinte e
      // o relogio ficariam na memoria do servidor para sempre.
      req.signal.addEventListener("abort", desligar);

      // Primeira linha na hora: proxy que junta bytes antes de repassar so
      // solta a resposta quando ve alguma coisa, e ate la a aba fica
      // "conectando".
      mandar(": aberto\n\n");
    },
  });

  return new Response(fluxo, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      // nginx junta a resposta em buffer por padrao, e com isso nenhum aviso
      // chega antes de a conexao fechar.
      "X-Accel-Buffering": "no",
    },
  });
}
