import { BotaoNovaFicha } from "@/components/ficha/botao-nova-ficha";
import { CartoesFicha } from "@/components/ficha/cartoes-ficha";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FICHAS } from "@/lib/ficha";

export default function Pagina() {
  return (
    <>
      <PageHeader
        titulo="Ficha técnica e modelagem"
        descricao="A especificação que faz a peça existir igual em todas as etapas. Abra uma ficha para ver o protótipo completo."
        acoes={<BotaoNovaFicha />}
      />

      {FICHAS.length === 0 ? (
        <Card>
          <EmptyState
            titulo="Nenhuma ficha ainda"
            descricao="A primeira ficha começa pelo protótipo: referência, grade, croqui e consumo de tecido."
            acao={<BotaoNovaFicha />}
          />
        </Card>
      ) : (
        /* So referencia e descricao: o card minimalista nao mostra mais nada, e
           a imagem vem do rascunho no navegador. */
        <CartoesFicha fichas={FICHAS.map((f) => ({ referencia: f.referencia, descricao: f.descricao }))} />
      )}
    </>
  );
}
