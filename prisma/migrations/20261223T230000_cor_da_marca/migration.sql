-- A cor da marca, quando uma pasta escolhe a sua (23/12/2026). Sem linha, a
-- marca fica na cor de fabrica de src/lib/marcas.ts.
CREATE TABLE "CorDaMarca" (
    "marca" VARCHAR(40) NOT NULL,
    "cor" VARCHAR(16) NOT NULL,
    CONSTRAINT "CorDaMarca_pkey" PRIMARY KEY ("marca")
);
