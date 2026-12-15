-- Varios quadros. Ate aqui havia um fluxo so, e as colunas eram a tabela
-- inteira; agora cada quadro tem as suas.
--
-- As colunas que ja existiam sao todas do mesmo fluxo, o da casa: o quadro
-- nasce aqui com elas dentro, e com o id fixo para que a migracao seja a
-- mesma em todo banco.
CREATE TABLE "Quadro" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Quadro_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Quadro_nome_key" ON "Quadro"("nome");

INSERT INTO "Quadro" ("id", "nome") VALUES ('quadro-producao', 'Produção');

-- Default so para preencher as linhas que ja estao la; depois sai, para que
-- coluna nova sem quadro seja erro do banco e nao uma coluna orfa.
ALTER TABLE "EtapaProducao" ADD COLUMN "quadroId" TEXT NOT NULL DEFAULT 'quadro-producao';
ALTER TABLE "EtapaProducao" ALTER COLUMN "quadroId" DROP DEFAULT;

-- O nome passa a ser unico dentro do quadro: todo quadro pode ter o seu
-- "Concluído".
DROP INDEX "EtapaProducao_rotulo_key";
DROP INDEX "EtapaProducao_posicao_idx";
CREATE UNIQUE INDEX "EtapaProducao_quadroId_rotulo_key" ON "EtapaProducao"("quadroId", "rotulo");
CREATE INDEX "EtapaProducao_quadroId_posicao_idx" ON "EtapaProducao"("quadroId", "posicao");

ALTER TABLE "EtapaProducao" ADD CONSTRAINT "EtapaProducao_quadroId_fkey" FOREIGN KEY ("quadroId") REFERENCES "Quadro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
