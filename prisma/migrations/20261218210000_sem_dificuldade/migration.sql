-- A escala de dificuldade do lote sai do sistema, a pedido da casa.
--
-- Era `String @default("indefinida")` com quatro degraus (indefinida, baixa,
-- media, alta), e dava tambem um dos filtros e uma das quatro ordenacoes do
-- quadro. Filtro, etiqueta no card, campo nos dois dialogos e ordenacao sairam
-- no mesmo commit.
--
-- IRREVERSIVEL: o valor de cada lote e descartado aqui. Nao ha backup do banco
-- de producao no momento em que esta migration foi escrita, e ela sera aplicada
-- pelo entrypoint assim que a imagem for republicada no Easypanel.

-- AlterTable
ALTER TABLE "OrdemProducao" DROP COLUMN "dificuldade";
