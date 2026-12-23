-- O status da compra, escolhido na coluna Status do Registro de Compras:
-- espera, negociacao, aprovado ou cancelado. So o aprovado entra no Controle
-- de Entrada. Pedido novo nasce em espera.
ALTER TABLE "Compra" ADD COLUMN "situacao" VARCHAR(20) NOT NULL DEFAULT 'espera';

-- Os pedidos que ja existiam estao no Controle de Entrada hoje: ficam como
-- aprovados (ou cancelados), para nenhum sumir da doca com a migracao.
UPDATE "Compra" SET "situacao" = CASE WHEN "canceladaEm" IS NULL THEN 'aprovado' ELSE 'cancelado' END;

ALTER TABLE "Compra" ADD CONSTRAINT "Compra_situacao_valida"
  CHECK ("situacao" IN ('espera', 'negociacao', 'aprovado', 'cancelado'));
-- canceladaEm continua sendo o "quando": cancelado e data andam juntos.
ALTER TABLE "Compra" ADD CONSTRAINT "Compra_cancelada_com_data"
  CHECK (("situacao" = 'cancelado') = ("canceladaEm" IS NOT NULL));
