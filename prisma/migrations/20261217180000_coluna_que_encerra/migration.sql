-- O fim do fluxo deixa de ser derivado da posicao e vira campo proprio: com a
-- casa reordenando coluna, arrastar uma para o fim mudava em silencio o que
-- conta como entregue (na coluna final nada atrasa).
-- AlterTable
ALTER TABLE "EtapaProducao" ADD COLUMN     "encerra" BOOLEAN NOT NULL DEFAULT false;

-- O backfill e a parte que nao pode falhar: sem ele todo quadro ja existente
-- acorda sem coluna que encerra, e tudo que ja saiu da fabrica volta a poder
-- marcar atrasado. Vai aqui e nao em prisma/seed.ts porque producao roda
-- `migrate deploy` no entrypoint e o seed so na mao.
-- DISTINCT ON pega uma linha por quadro, a de maior posicao, que e
-- exatamente a regra que valia ate esta migration.
UPDATE "EtapaProducao"
SET "encerra" = true
WHERE "id" IN (
  SELECT DISTINCT ON ("quadroId") "id"
  FROM "EtapaProducao"
  ORDER BY "quadroId", "posicao" DESC, "rotulo" DESC
);
