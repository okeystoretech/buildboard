-- CreateTable
CREATE TABLE "RoloTecido" (
    "id" TEXT NOT NULL,
    "cpf" TEXT NOT NULL,
    "numeroBase" INTEGER NOT NULL,
    "roloPaiId" TEXT,
    "compraId" TEXT,
    "fornecedorId" TEXT,
    "dataEntrada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notaFiscal" TEXT NOT NULL DEFAULT '',
    "notaFiscalUrl" TEXT NOT NULL DEFAULT '',
    "artigo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL DEFAULT '',
    "composicao" TEXT NOT NULL DEFAULT '',
    "lote" TEXT NOT NULL DEFAULT '',
    "numeroRoloFornecedor" TEXT NOT NULL DEFAULT '',
    "corFornecedor" TEXT NOT NULL DEFAULT '',
    "corAlpha" TEXT NOT NULL DEFAULT '',
    "codigoTecidoAlpha" TEXT NOT NULL DEFAULT '',
    "larguraPadraoM" DECIMAL(8,3),
    "larguraRevisaoM" DECIMAL(8,3),
    "metragemFornecedorM" DECIMAL(12,4) NOT NULL,
    "metragemRevisaoM" DECIMAL(12,4),
    "precoUnitario" DECIMAL(12,4),
    "disponibilidade" TEXT NOT NULL DEFAULT 'disponivel',
    "qualidade" TEXT NOT NULL DEFAULT 'analise',
    "localizacao" TEXT NOT NULL DEFAULT 'area_espera',
    "endereco" TEXT NOT NULL DEFAULT '',
    "revisor" TEXT NOT NULL DEFAULT '',
    "codigoAvaria" TEXT NOT NULL DEFAULT '',
    "descricaoAvaria" TEXT NOT NULL DEFAULT '',
    "evidenciaUrl" TEXT NOT NULL DEFAULT '',
    "revisadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoloTecido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimentacaoRolo" (
    "id" TEXT NOT NULL,
    "roloId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "quantidadeM" DECIMAL(12,4) NOT NULL,
    "ordemNumero" TEXT,
    "referenciaOc" TEXT NOT NULL DEFAULT '',
    "observacao" TEXT NOT NULL DEFAULT '',
    "usuarioId" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovimentacaoRolo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContagemBalanco" (
    "id" TEXT NOT NULL,
    "roloId" TEXT NOT NULL,
    "referenciaAno" INTEGER NOT NULL,
    "contagem1M" DECIMAL(12,4),
    "responsavel1" TEXT NOT NULL DEFAULT '',
    "contagem2M" DECIMAL(12,4),
    "responsavel2" TEXT NOT NULL DEFAULT '',
    "ajustadoEm" TIMESTAMP(3),
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContagemBalanco_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RoloTecido_cpf_key" ON "RoloTecido"("cpf");

-- CreateIndex
CREATE INDEX "RoloTecido_notaFiscal_idx" ON "RoloTecido"("notaFiscal");

-- CreateIndex
CREATE INDEX "RoloTecido_numeroBase_idx" ON "RoloTecido"("numeroBase");

-- CreateIndex
CREATE INDEX "RoloTecido_disponibilidade_qualidade_localizacao_idx" ON "RoloTecido"("disponibilidade", "qualidade", "localizacao");

-- CreateIndex
CREATE INDEX "RoloTecido_endereco_idx" ON "RoloTecido"("endereco");

-- CreateIndex
CREATE INDEX "MovimentacaoRolo_roloId_criadaEm_idx" ON "MovimentacaoRolo"("roloId", "criadaEm");

-- CreateIndex
CREATE INDEX "MovimentacaoRolo_ordemNumero_idx" ON "MovimentacaoRolo"("ordemNumero");

-- CreateIndex
CREATE UNIQUE INDEX "ContagemBalanco_roloId_referenciaAno_key" ON "ContagemBalanco"("roloId", "referenciaAno");

-- AddForeignKey
ALTER TABLE "RoloTecido" ADD CONSTRAINT "RoloTecido_roloPaiId_fkey" FOREIGN KEY ("roloPaiId") REFERENCES "RoloTecido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoloTecido" ADD CONSTRAINT "RoloTecido_compraId_fkey" FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoloTecido" ADD CONSTRAINT "RoloTecido_fornecedorId_fkey" FOREIGN KEY ("fornecedorId") REFERENCES "Fornecedor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimentacaoRolo" ADD CONSTRAINT "MovimentacaoRolo_roloId_fkey" FOREIGN KEY ("roloId") REFERENCES "RoloTecido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimentacaoRolo" ADD CONSTRAINT "MovimentacaoRolo_ordemNumero_fkey" FOREIGN KEY ("ordemNumero") REFERENCES "OrdemProducao"("numero") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimentacaoRolo" ADD CONSTRAINT "MovimentacaoRolo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContagemBalanco" ADD CONSTRAINT "ContagemBalanco_roloId_fkey" FOREIGN KEY ("roloId") REFERENCES "RoloTecido"("id") ON DELETE CASCADE ON UPDATE CASCADE;
