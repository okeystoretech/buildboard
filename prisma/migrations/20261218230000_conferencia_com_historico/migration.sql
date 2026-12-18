-- A conferencia do pedido ganha tres coisas, pedidas pela casa na mesma leva.
--
-- 1. A justificativa da reprovacao, por cor (teto de 250 cobrado no app): e a
--    "Descricao da Avaria" que a aba de devolucao vai ler.
-- 2. O que o almoxarifado contou na entrada: metros, volumes e rolos. Nulos
--    de proposito — zero e uma contagem, e diria que o rolo chegou vazio.
-- 3. O log de movimentacao do card, de onde sai TAMBEM o tempo em cada etapa,
--    derivado. Sem campo `entrouNaEtapaEm`: duas colunas guardando a mesma
--    data discordam no primeiro desfazer.
--
-- Nada aqui apaga dado. Pedido movido antes desta migration fica sem evento,
-- e a tela escreve "-" em vez de inventar tempo.


-- AlterTable
ALTER TABLE "Compra" ADD COLUMN     "metrosRecebidos" DECIMAL(12,4),
ADD COLUMN     "rolosRecebidos" INTEGER,
ADD COLUMN     "volumesRecebidos" INTEGER;

-- AlterTable
ALTER TABLE "CorDaCompra" ADD COLUMN     "reprovadaMotivo" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "EventoRevisao" (
    "id" TEXT NOT NULL,
    "compraId" TEXT NOT NULL,
    "usuarioId" TEXT,
    "quando" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "de" TEXT NOT NULL DEFAULT '',
    "para" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "EventoRevisao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventoRevisao_compraId_quando_idx" ON "EventoRevisao"("compraId", "quando");

-- AddForeignKey
ALTER TABLE "EventoRevisao" ADD CONSTRAINT "EventoRevisao_compraId_fkey" FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoRevisao" ADD CONSTRAINT "EventoRevisao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

