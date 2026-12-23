-- A cor da pasta: um tom da paleta das colunas e tags ou um hex de seis
-- digitos. Vazio e "a cor da marca", entao as pastas que ja existiam nao mudam.
ALTER TABLE "Pasta" ADD COLUMN "cor" VARCHAR(16) NOT NULL DEFAULT '';
