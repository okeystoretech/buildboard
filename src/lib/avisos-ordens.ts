/**
 * O aviso de que o quadro de Ordens mudou.
 *
 * Uma pessoa grava, as outras precisam saber. Quem grava e uma Server Action;
 * quem espera e a rota `/ordens/eventos`, que segura uma conexao aberta por
 * aba. Este arquivo e o encontro dos dois: uma lista de ouvintes na memoria do
 * processo.
 *
 * Na memoria, e nao numa fila (Redis, Postgres LISTEN/NOTIFY): a casa roda um
 * processo so. Dois processos atras de um balanceador so avisariam as abas
 * presas no mesmo processo de quem gravou.
 *
 * shortcut: so funciona com um processo. Trocar por Postgres LISTEN/NOTIFY no
 * dia em que houver mais de uma instancia servindo o mesmo banco — e o banco
 * ja esta la, nao precisa de peca nova.
 *
 * Sem o conteudo da mudanca de proposito: o aviso diz "mudou", e a aba vai
 * buscar o quadro inteiro de novo. Mandar o que mudou seria uma segunda copia
 * da leitura do quadro, com a chance propria de divergir dela.
 *
 * Sem o quadro que mudou, tambem: a acao que grava conhece o lote ou a coluna,
 * nao o quadro, e descobri-lo custaria uma consulta a cada gravacao. A aba de
 * outro quadro recarrega a toa — uma consulta — e isso e mais barato do que
 * uma consulta por gravacao.
 */

// Em dev o Next recarrega o modulo a cada edicao. Sem guardar no global, as
// conexoes abertas antes da recarga ficariam ouvindo uma lista que ninguem
// mais avisa: a aba parece conectada e nunca recebe nada.
const g = globalThis as unknown as { ouvintesDoQuadro?: Set<() => void> };
const ouvintes = (g.ouvintesDoQuadro ??= new Set<() => void>());

/** Avisa toda aba aberta que o quadro mudou. */
export function avisarQuadro(): void {
  // Copia antes de percorrer: um ouvinte que se descadastra no meio (aba
  // fechada entre dois avisos) mudaria o Set durante a volta.
  for (const avisar of [...ouvintes]) {
    try {
      avisar();
    } catch {
      // Aba que ja foi embora nao derruba o aviso das outras.
    }
  }
}

/** Registra uma aba. Devolve como tira-la da lista. */
export function ouvirQuadro(avisar: () => void): () => void {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

/** Quantas abas estao presas agora. So o portao usa. */
export function quantasAbas(): number {
  return ouvintes.size;
}
