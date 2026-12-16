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
 * Com o quadro que mudou: a aba que esta vendo outro quadro nao recarrega a
 * toa. `null` e "todos" — e o que vai no aviso de tag e de quadro, que mudam
 * o que toda aba desenha, e no de lote ou coluna que ja nao da para localizar.
 */

// Em dev o Next recarrega o modulo a cada edicao. Sem guardar no global, as
// conexoes abertas antes da recarga ficariam ouvindo uma lista que ninguem
// mais avisa: a aba parece conectada e nunca recebe nada.
type Ouvinte = (quadro: string | null) => void;

const g = globalThis as unknown as { ouvintesDoQuadro?: Set<Ouvinte> };
const ouvintes = (g.ouvintesDoQuadro ??= new Set<Ouvinte>());

// O id vai por dentro do protocolo do SSE, onde a linha em branco separa um
// aviso do outro: um id com quebra de linha quebraria o fluxo para todas as
// abas. Os nossos sao uuid, mas a conferencia mora aqui, na fronteira, e nao
// na confianca de que todo chamador futuro passe um id do banco.
const ID = /^[\w-]{1,64}$/;

/**
 * Avisa as abas que o quadro mudou.
 *
 * `null` avisa todas. Id fora do formato tambem: perder o aviso seria deixar
 * alguem com o quadro velho, e avisar demais custa uma consulta.
 */
export function avisarQuadro(quadro: string | null): void {
  const qual = quadro !== null && ID.test(quadro) ? quadro : null;
  // Copia antes de percorrer: um ouvinte que se descadastra no meio (aba
  // fechada entre dois avisos) mudaria o Set durante a volta.
  for (const avisar of [...ouvintes]) {
    try {
      avisar(qual);
    } catch {
      // Aba que ja foi embora nao derruba o aviso das outras.
    }
  }
}

/** Registra uma aba. Devolve como tira-la da lista. */
export function ouvirQuadro(avisar: Ouvinte): () => void {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

/** Quantas abas estao presas agora. So o portao usa. */
export function quantasAbas(): number {
  return ouvintes.size;
}
