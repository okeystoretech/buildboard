"use client";

import { useState, useTransition, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { AbasFicha } from "@/components/ficha/abas";
import { BotaoImprimir } from "@/components/ficha/botao-imprimir";
import { GavetaCatalogo } from "@/components/ficha/gaveta-catalogo";
import { FolhaDescritivo } from "@/components/ficha/folha-descritivo";
import { FolhaMedidas } from "@/components/ficha/folha-medidas";
import { FolhaImagens } from "@/components/ficha/folha-imagens";
import { FolhaMedidasMolde } from "@/components/ficha/folha-medidas-molde";
import { FolhaOperacional } from "@/components/ficha/folha-operacional";
import { FolhaPreCusto } from "@/components/ficha/folha-pre-custo";
import { FolhaPrototipo } from "@/components/ficha/folha-prototipo";
import { FolhaTecnica } from "@/components/ficha/folha-tecnica";
import { Button, estiloBotao } from "@/components/ui/button";
import {
  ABAS_FICHA,
  completudeDaAba,
  folhasNoPapel,
  pendencias,
  type AbaFicha,
  type Completude,
  type FichaTecnica,
} from "@/lib/ficha";
import { marcaPorNome } from "@/lib/marcas";
import { salvarFicha } from "@/lib/acoes-ficha";
import { limparRascunho, useRascunho } from "@/lib/rascunho";
import { cn } from "@/lib/utils";

/**
 * O que embrulha uma folha que esta pessoa pode ler e nao escrever.
 *
 * A aba que ela nao alcanca aparece e se le, mas nao se escreve — decidido em
 * 14/12, no lugar de esconde-la: quem abre a ficha precisa ver a peca inteira.
 *
 * `<fieldset disabled>` desliga todo campo e botao de dentro de uma vez, sem
 * que nenhuma das oito folhas precise saber o que e permissao. `contents` o
 * mantem fora do layout — a folha continua desenhada como sempre foi. E
 * `pointer-events-none` alcanca o que nao e campo de formulario: as marcacoes
 * do croqui e das imagens, que se fazem clicando no desenho, e que o fieldset
 * sozinho nao desliga.
 *
 * Fora do componente de proposito: declarado dentro do render, o React o
 * trataria como um tipo novo a cada tecla e remontaria a folha inteira,
 * levando junto o foco de quem estava digitando.
 *
 * A tela nao e a guarda. Quem forjar a chamada esbarra em `fundirPorAba`, no
 * servidor, e o portao `permissao-aba` prova isso.
 */
function Bloqueavel({
  bloqueada,
  aviso = "Esta aba não está entre as suas: você vê o que está preenchido, mas não edita.",
  children,
}: {
  bloqueada: boolean;
  aviso?: string;
  children: ReactNode;
}) {
  if (!bloqueada) return children;
  return (
    <>
      <p
        role="status"
        className="nao-imprime rounded-md bg-secondary-container text-on-secondary-container px-gutter-md py-gutter-sm font-body text-body-md"
      >
        <strong className="font-semibold">Somente leitura.</strong> {aviso}
      </p>
      <fieldset disabled className="contents pointer-events-none">
        {children}
      </fieldset>
    </>
  );
}

// pastaId so na ficha nova: e a pasta onde ela nasce. Na edicao vem undefined
// e a pasta fica como esta — mudar de pasta e o menu do card.
export function FichaPrototipo({
  chave,
  inicial,
  pastaId,
  abasPermitidas,
  voltarPara = "/ficha-tecnica",
  leitura = false,
}: {
  chave: string;
  inicial: FichaTecnica;
  pastaId?: string;
  // As abas que esta pessoa alcanca. Vem da pagina, que leu a sessao no
  // servidor: a tela nao decide nada disso — a Server Action confere de novo,
  // e e la que a regra vale.
  abasPermitidas: readonly AbaFicha[];
  // Para onde o "Voltar" leva. A ficha nasce e vive dentro de uma pasta, e
  // cair na lista de pastas obriga a entrar nela de novo a cada ida e volta.
  voltarPara?: string;
  // Aberta do quadro de producao: le e imprime, sem Salvar, sem catalogo e
  // sem o Pre-custo, cujos dados a pagina nem manda.
  leitura?: boolean;
}) {
  const [rascunho, atualizar] = useRascunho(chave, inicial);
  // Todas as abas, na ordem de ABAS_FICHA, que e a que o papel segue. A que
  // esta pessoa nao alcanca aparece aqui e nasce bloqueada la embaixo: quem
  // abre a ficha precisa ver a peca inteira, e so nao pode mexer no que nao e
  // seu.
  const abas = leitura ? ABAS_FICHA.filter((a) => a.id !== "pre-custo") : ABAS_FICHA;
  // Nenhuma aba marcada ao abrir: quem imprime escolhe o que vai para o papel,
  // em vez de desmarcar sete folhas para tirar uma. O botao Imprimir fica
  // desabilitado ate a primeira marca, entao a lista vazia nao imprime nada.
  const [impressas, setImpressas] = useState<string[]>([]);
  const [aba, setAba] = useState<AbaFicha>(abas[0]?.id ?? "prototipo");
  const f = rascunho.ficha;

  const completudes = Object.fromEntries(
    abas.map((a) => [a.id, completudeDaAba(a.id, f)]),
  ) as Record<AbaFicha, Completude>;

  // A ficha e um registro so, e uma pendencia de qualquer aba trava o Salvar
  // de todas. Por isso o aviso fica aqui e nao dentro de uma folha: deixado na
  // aba 1, uma linha em branco na aba 2 apagaria o botao sem nada na tela
  // dizendo por que.
  const faltando = pendencias(f);

  const router = useRouter();
  const [salvando, iniciarGravacao] = useTransition();
  const [erros, setErros] = useState<string[]>([]);
  // Instantaneo do que foi gravado, em vez de um booleano: assim o aviso de
  // "salva" some sozinho na primeira tecla, sem ninguem ter que apaga-lo.
  const [gravado, setGravado] = useState<string | null>(null);
  const salvo = gravado !== null && gravado === JSON.stringify(f);

  // "ficha:REF" e edicao e "rascunho:SLUG" e ficha nova. A referencia original
  // separa criar de atualizar, e deixa corrigir a propria referencia sem que
  // isso vire uma segunda ficha.
  const referenciaOriginal = chave.startsWith("ficha:")
    ? chave.slice("ficha:".length)
    : null;

  const salvar = () =>
    iniciarGravacao(async () => {
      const r = await salvarFicha(f, referenciaOriginal, pastaId ?? null);
      setErros(r.ok ? [] : r.erros);
      setGravado(r.ok ? JSON.stringify(f) : null);
      if (r.ok && referenciaOriginal === null) {
        // O rascunho da pasta sai antes de navegar, senao a proxima ficha
        // daquela pasta abriria com esta dentro.
        limparRascunho(chave);
        router.push(`/ficha-tecnica/${r.referencia}`);
      }
    });

  // Marca desconhecida (ficha antiga, marca recem-criada) fica sem as duas
  // variaveis, e a faixa cai no token do tema pela queda do var().
  const daMarca = marcaPorNome(f.marca);
  const coresDaMarca = daMarca
    ? ({
        "--faixa-marca": daMarca.faixa,
        "--tinta-faixa-marca": daMarca.tinta,
      } as CSSProperties)
    : undefined;

  // Quem sai no papel: marcada no dialogo e com alguma coisa dentro. A regra,
  // e o porque de a ficha toda vazia sair assim mesmo, estao em folhasNoPapel.
  const saem = folhasNoPapel(impressas as AbaFicha[], completudes);
  const noPapel = (id: AbaFicha) => saem.includes(id);

  // Tela e papel escolhem folhas por criterios diferentes: na tela aparece a
  // aba aberta, no papel as marcadas no dialogo. Por isso cada midia recebe
  // uma declaracao so — combinar "hidden" com "print:flex" deixaria a ordem
  // das classes decidir o que sai impresso.
  const visibilidade = (id: AbaFicha) =>
    cn(id === aba ? "flex" : "hidden", noPapel(id) ? "print:flex" : "print:hidden");

  const avisoLeitura = leitura ? "Aberta pelo quadro de produção: aqui a ficha só se lê e se imprime." : undefined;

  /** A aba que esta pessoa nao alcanca: le-se, nao se escreve. */
  const bloqueada = (id: AbaFicha) => !abasPermitidas.includes(id);

  // Quebra antes de cada folha impressa menos a primeira. Fixa na segunda aba
  // sairia uma pagina em branco sempre que so ela fosse marcada.
  const quebra = (id: AbaFicha) =>
    noPapel(id) &&
    abas.findIndex((a) => noPapel(a.id)) !== abas.findIndex((a) => a.id === id)
      ? "print:break-before-page"
      : "";

  return (
    <article className="ficha flex flex-col gap-gutter-md print:gap-px">
      <div className="nao-imprime flex items-center justify-between gap-gutter-sm">
        {/* <button> dentro de <a> e HTML invalido: o link usa o estilo do botao. */}
        <Link
          href={voltarPara}
          className={estiloBotao({ variant: "secondary", size: "sm" })}
        >
          <ArrowLeft className="size-[18px]" aria-hidden />
          Voltar
        </Link>
        <span className="flex items-center gap-gutter-sm">
          <BotaoImprimir
            abas={abas}
            selecionadas={impressas}
            aoMudar={setImpressas}
          />
{leitura ? null : (
            <Button
              size="sm"
              onClick={salvar}
              disabled={salvando || faltando.length > 0}
              carregando={salvando}
            >
              {salvando ? null : <Save className="size-[18px]" aria-hidden />}
              {salvando ? "Salvando…" : "Salvar"}
            </Button>
          )}
        </span>
      </div>

      {/* O catalogo fica ao lado das abas, nao dentro delas: um botao que nao
          e aba nao entra num role="tablist", e o que ele abre nao e uma folha
          da ficha. */}
      <div className="nao-imprime flex flex-wrap items-end justify-between gap-gutter-sm">
        <AbasFicha ativa={aba} aoTrocar={setAba} completudes={completudes} abas={abas} />
        {leitura ? null : <GavetaCatalogo />}
      </div>

      {/* Gravacao e da ficha inteira, nao de uma aba: os avisos ficam acima
          das folhas para nao sumirem quando alguem troca de aba. */}
      {leitura || faltando.length === 0 ? null : (
        <p
          role="status"
          className="nao-imprime rounded-md bg-secondary-container text-on-secondary-container px-gutter-md py-gutter-sm font-body text-body-md"
        >
          <strong className="font-semibold">
            Faltam {faltando.length} campo(s)
          </strong>{" "}
          para a ficha virar contrato: {faltando.join(", ")}. O rascunho fica
          neste navegador até você salvar.
        </p>
      )}

      {erros.length === 0 ? null : (
        <p
          role="alert"
          className="nao-imprime rounded-md bg-error-container text-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
        >
          <strong className="font-semibold">Não foi possível salvar.</strong>{" "}
          {erros.join(" ")}
        </p>
      )}

      {!salvo ? null : (
        <p
          role="status"
          className="nao-imprime rounded-md bg-secondary-container text-on-secondary-container px-gutter-md py-gutter-sm font-body text-body-md"
        >
          <strong className="font-semibold">Ficha salva.</strong>
        </p>
      )}

      <div
        id="painel-prototipo"
        role="tabpanel"
        aria-labelledby="aba-prototipo"
        style={coresDaMarca}
        className={cn(
          "folha flex-col gap-gutter-md print:gap-px",
          visibilidade("prototipo"),
        )}
      >
        <Bloqueavel bloqueada={bloqueada("prototipo")} aviso={avisoLeitura}>
          <FolhaPrototipo rascunho={rascunho} atualizar={atualizar} />
        </Bloqueavel>
      </div>

      {leitura ? null : (
        <div
          id="painel-pre-custo"
          role="tabpanel"
          aria-labelledby="aba-pre-custo"
          style={coresDaMarca}
          className={cn(
            "folha flex-col gap-gutter-md print:gap-px",
            visibilidade("pre-custo"),
            quebra("pre-custo"),
          )}
        >
          <Bloqueavel bloqueada={bloqueada("pre-custo")} aviso={avisoLeitura}>
            <FolhaPreCusto rascunho={rascunho} atualizar={atualizar} />
          </Bloqueavel>
        </div>
      )}

      <div
        id="painel-tecnica"
        role="tabpanel"
        aria-labelledby="aba-tecnica"
        style={coresDaMarca}
        className={cn(
          "folha flex-col gap-gutter-md print:gap-px",
          visibilidade("tecnica"),
          quebra("tecnica"),
        )}
      >
        <Bloqueavel bloqueada={bloqueada("tecnica")} aviso={avisoLeitura}>
          <FolhaTecnica rascunho={rascunho} atualizar={atualizar} />
        </Bloqueavel>
      </div>

      <div
        id="painel-operacional"
        role="tabpanel"
        aria-labelledby="aba-operacional"
        style={coresDaMarca}
        className={cn(
          "folha flex-col gap-gutter-md print:gap-px",
          visibilidade("operacional"),
          quebra("operacional"),
        )}
      >
        <Bloqueavel bloqueada={bloqueada("operacional")} aviso={avisoLeitura}>
          <FolhaOperacional rascunho={rascunho} atualizar={atualizar} />
        </Bloqueavel>
      </div>

      <div
        id="painel-descritivo-molde"
        role="tabpanel"
        aria-labelledby="aba-descritivo-molde"
        style={coresDaMarca}
        className={cn(
          "folha flex-col gap-gutter-md print:gap-px",
          visibilidade("descritivo-molde"),
          quebra("descritivo-molde"),
        )}
      >
        <Bloqueavel bloqueada={bloqueada("descritivo-molde")} aviso={avisoLeitura}>
          <FolhaDescritivo
            f={f}
            mudar={(campo, valor) =>
              atualizar((a) => ({ ...a, ficha: { ...a.ficha, [campo]: valor } }))
            }
          />
        </Bloqueavel>
      </div>

      <div
        id="painel-imagens"
        role="tabpanel"
        aria-labelledby="aba-imagens"
        style={coresDaMarca}
        className={cn(
          "folha flex-col gap-gutter-md print:gap-px",
          visibilidade("imagens"),
          quebra("imagens"),
        )}
      >
        <Bloqueavel bloqueada={bloqueada("imagens")} aviso={avisoLeitura}>
          <FolhaImagens rascunho={rascunho} atualizar={atualizar} />
        </Bloqueavel>
      </div>

      <div
        id="painel-medidas"
        role="tabpanel"
        aria-labelledby="aba-medidas"
        style={coresDaMarca}
        className={cn(
          "folha flex-col gap-gutter-md print:gap-px",
          visibilidade("medidas"),
          quebra("medidas"),
        )}
      >
        <Bloqueavel bloqueada={bloqueada("medidas")} aviso={avisoLeitura}>
          <FolhaMedidas rascunho={rascunho} atualizar={atualizar} />
        </Bloqueavel>
      </div>

      <div
        id="painel-medidas-molde"
        role="tabpanel"
        aria-labelledby="aba-medidas-molde"
        style={coresDaMarca}
        className={cn(
          "folha flex-col gap-gutter-md print:gap-px",
          visibilidade("medidas-molde"),
          quebra("medidas-molde"),
        )}
      >
        <Bloqueavel bloqueada={bloqueada("medidas-molde")} aviso={avisoLeitura}>
          <FolhaMedidasMolde rascunho={rascunho} atualizar={atualizar} />
        </Bloqueavel>
      </div>
    </article>
  );
}
