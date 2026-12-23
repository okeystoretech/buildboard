-- A Conferencia do pedido ganha a etapa Devolucao (do Financeiro) no lugar de
-- "Liberar saldo no estoque", e "Revisar tecido" vira a etapa final, encerrada
-- pelo botao Concluir.
ALTER TABLE "EtapaRevisao" ADD COLUMN "devolucao" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Compra" ADD COLUMN "revisaoConcluidaEm" TIMESTAMP(3);

-- Quem estava em "Liberar saldo" ja tinha passado pela revisao: volta para
-- "Revisar tecido", em vez de aparecer na Devolucao sem ter sido reprovado.
UPDATE "Compra" SET "etapaRevisao" = COALESCE((SELECT "id" FROM "EtapaRevisao" WHERE "rotulo" = 'Revisar tecido'), "etapaRevisao")
WHERE "etapaRevisao" IN (SELECT "id" FROM "EtapaRevisao" WHERE "rotulo" = 'Liberar saldo no estoque');

UPDATE "EtapaRevisao" SET "rotulo" = 'Devolução', "setor" = 'financeiro', "devolucao" = true
WHERE "rotulo" = 'Liberar saldo no estoque';

-- Pedido que ja gerou rolo ja deu entrada no estoque: conta como concluido.
UPDATE "Compra" c SET "revisaoConcluidaEm" = now()
WHERE EXISTS (SELECT 1 FROM "RoloTecido" r WHERE r."compraId" = c."id");
