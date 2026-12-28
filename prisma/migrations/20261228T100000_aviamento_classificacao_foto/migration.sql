-- Aviamento ganha classificacao (texto livre) e foto (caminho no cofre do
-- croqui). Aviamento que ja existia fica sem classe e sem foto.
ALTER TABLE "Aviamento" ADD COLUMN     "classificacao" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "fotoAlt" TEXT,
ADD COLUMN     "fotoUrl" TEXT;
