-- Tiras/Rolote e Vies viram lista (28/12/2026): a peca pode levar mais de uma.
-- Os dois blocos fixos da Ficha passam para TiraFicha como a primeira linha de
-- cada tipo, e so quando tinham algum campo escrito: bloco em branco nunca foi
-- dado, era o lugar vazio da folha.

-- CreateTable
CREATE TABLE "TiraFicha" (
    "fichaReferencia" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "comprimentoLargura" TEXT NOT NULL DEFAULT '',
    "sentido" TEXT NOT NULL DEFAULT '',
    "tecido" TEXT NOT NULL DEFAULT '',
    "aparelho" TEXT NOT NULL DEFAULT '',
    "quantidade" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "TiraFicha_pkey" PRIMARY KEY ("fichaReferencia","tipo","ordem")
);

-- AddForeignKey
ALTER TABLE "TiraFicha" ADD CONSTRAINT "TiraFicha_fichaReferencia_fkey" FOREIGN KEY ("fichaReferencia") REFERENCES "Ficha"("referencia") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copia antes de apagar as colunas.
INSERT INTO "TiraFicha" ("fichaReferencia", "tipo", "ordem", "comprimentoLargura", "sentido", "tecido", "aparelho", "quantidade")
SELECT "referencia", 'tiras', 0, "tirasComprimentoLargura", "tirasSentido", "tirasTecido", "tirasAparelho", "tirasQuantidade"
FROM "Ficha"
WHERE btrim("tirasComprimentoLargura" || "tirasSentido" || "tirasTecido" || "tirasAparelho" || "tirasQuantidade") <> '';

INSERT INTO "TiraFicha" ("fichaReferencia", "tipo", "ordem", "comprimentoLargura", "sentido", "tecido", "aparelho", "quantidade")
SELECT "referencia", 'vies', 0, "viesComprimentoLargura", "viesSentido", "viesTecido", "viesAparelho", "viesQuantidade"
FROM "Ficha"
WHERE btrim("viesComprimentoLargura" || "viesSentido" || "viesTecido" || "viesAparelho" || "viesQuantidade") <> '';

-- AlterTable
ALTER TABLE "Ficha" DROP COLUMN "tirasAparelho",
DROP COLUMN "tirasComprimentoLargura",
DROP COLUMN "tirasQuantidade",
DROP COLUMN "tirasSentido",
DROP COLUMN "tirasTecido",
DROP COLUMN "viesAparelho",
DROP COLUMN "viesComprimentoLargura",
DROP COLUMN "viesQuantidade",
DROP COLUMN "viesSentido",
DROP COLUMN "viesTecido";
