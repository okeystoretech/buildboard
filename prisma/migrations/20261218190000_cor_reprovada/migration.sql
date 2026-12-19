-- A reprovacao por cor. A casa decidiu em 18/12/2026 que o conferente reprova
-- COR e nao pedido: um rolo com defeito nao condena os outros dois do mesmo
-- pedido, e com todas as cores reprovadas o pedido inteiro cai.
--
-- A linha NAO sai da tabela. "Removido do pedido" e o que a tela faz: a cor
-- reprovada deixa de contar na chegada e some do fluxo da conferencia. Apagar
-- de verdade perderia quanto foi reprovado, de qual cor e em que etapa — que e
-- exatamente o que a aba de devolucao de materiais vai precisar ler quando
-- existir. Enquanto ela nao existe, estes dois campos sao o rastro.
-- AlterTable
ALTER TABLE "CorDaCompra" ADD COLUMN     "reprovadaEm" TIMESTAMP(3);
-- Em que coluna da revisao o rolo caiu. Texto e nao chave estrangeira pelo
-- mesmo motivo de "Compra.etapaRevisao": a etapa se apaga da tela, e o rastro
-- da devolucao nao pode ir junto.
ALTER TABLE "CorDaCompra" ADD COLUMN     "reprovadaNaEtapa" TEXT NOT NULL DEFAULT '';
