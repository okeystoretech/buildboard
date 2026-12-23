-- A contagem da doca passa a ser por cor: metros (tecido) ou pecas (aviamento)
-- de cada cor do pedido. Pedido de uma cor so herda a contagem que ja tinha.
ALTER TABLE "CorDaCompra" ADD COLUMN "quantidadeRecebida" DECIMAL(12,4);

UPDATE "CorDaCompra" k SET "quantidadeRecebida" =
  CASE WHEN c."tipo" = 'aviamento' THEN c."rolosRecebidos" ELSE c."metrosRecebidos" END
FROM "Compra" c
WHERE c."id" = k."compraId"
  AND (SELECT count(*) FROM "CorDaCompra" o WHERE o."compraId" = c."id") = 1;
