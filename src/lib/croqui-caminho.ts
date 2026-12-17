/**
 * O formato do endereco de uma imagem guardada no cofre do sistema.
 *
 * Mora sozinho, e nao dentro de ficha.ts, porque quem o usa esta dos dois
 * lados: a ficha e o limpador do conteudo rico (conteudo.ts), que a ficha
 * passou a usar na Combinacao. Com a constante em ficha.ts os dois arquivos
 * se importavam em circulo, e CONTEUDO_VAZIO — que e `const`, nao funcao —
 * morria em "Cannot access before initialization" ao carregar.
 *
 * O url vai direto para o src de uma <img>. Restringi-lo ao formato da rota
 * propria e o que impede qualquer valor vindo do cliente — data:, javascript:,
 * endereco de terceiro — de chegar ao atributo. O nome e o sha256 do conteudo,
 * escrito por salvarCroqui.
 */
export const CAMINHO_CROQUI = /^\/croqui\/[0-9a-f]{64}\.webp$/;

/**
 * O formato do endereco de uma nota fiscal, no mesmo cofre.
 *
 * Mesma rota e mesma guarda de sessao do croqui; o que muda e a extensao,
 * porque a nota chega como PDF tantas vezes quanto como foto do papel.
 *
 * Separado de CAMINHO_CROQUI de proposito, e nao uma ampliacao dele: o croqui
 * vai direto para o src de uma <img>, e um .pdf ali nao desenha nada — a
 * ficha continua aceitando so o que ela sabe desenhar.
 */
export const CAMINHO_NOTA = /^\/croqui\/[0-9a-f]{64}\.(?:webp|pdf)$/;
