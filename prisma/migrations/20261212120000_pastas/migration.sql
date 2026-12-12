-- A ficha passa a morar dentro de uma pasta, e a marca sai da ficha para a
-- pasta. A ordem importa: a coluna entra nulavel, as pastas das fichas que ja
-- existem sao criadas, a coluna e preenchida e so depois vira obrigatoria.
-- Coluna NOT NULL direto nao entra numa tabela que ja tem ficha dentro.

-- CreateTable
CREATE TABLE "Pasta" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pasta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Pasta_marca_ano_nome_key" ON "Pasta"("marca", "ano", "nome");

-- AlterTable
ALTER TABLE "Ficha" ADD COLUMN "pastaId" TEXT;

-- Uma pasta por (marca, ano) do que ja esta na tabela. O ano vem dos quatro
-- ultimos digitos da referencia, que e como a planilha a escreve ("2922026");
-- referencia fora desse formato cai no ano corrente, para nao perder a ficha.
INSERT INTO "Pasta" ("id", "nome", "marca", "ano")
SELECT gen_random_uuid()::text, 'Fichas de ' || g.ano::text, g.marca, g.ano
FROM (
  SELECT DISTINCT
    "marca" AS marca,
    CASE WHEN "referencia" ~ '[0-9]{4}$'
         THEN right("referencia", 4)::int
         ELSE EXTRACT(YEAR FROM CURRENT_DATE)::int END AS ano
  FROM "Ficha"
) g;

UPDATE "Ficha" f
SET "pastaId" = p."id"
FROM "Pasta" p
WHERE p."marca" = f."marca"
  AND p."ano" = CASE WHEN f."referencia" ~ '[0-9]{4}$'
                     THEN right(f."referencia", 4)::int
                     ELSE EXTRACT(YEAR FROM CURRENT_DATE)::int END;

-- Qualquer ficha que tenha sobrado sem pasta derruba este passo e a migration
-- inteira volta atras: ficha orfa e pior que migration falhada.
ALTER TABLE "Ficha" ALTER COLUMN "pastaId" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "Ficha" ADD CONSTRAINT "Ficha_pastaId_fkey" FOREIGN KEY ("pastaId") REFERENCES "Pasta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- DropColumn: depois do UPDATE, que le esta coluna.
ALTER TABLE "Ficha" DROP COLUMN "marca";
