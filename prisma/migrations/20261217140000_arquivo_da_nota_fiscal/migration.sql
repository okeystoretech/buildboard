-- O arquivo da nota fiscal no cofre do sistema (/croqui/<sha256>.webp ou .pdf).
-- NOT NULL com default '': vazio e "sem anexo", como notaFiscal ja e "sem
-- numero". Os dois sao a mesma nota, e nulo so num deles faria a tela tratar
-- diferente o que para quem le e a mesma ausencia.
ALTER TABLE "Compra" ADD COLUMN     "notaFiscalUrl" TEXT NOT NULL DEFAULT '';
