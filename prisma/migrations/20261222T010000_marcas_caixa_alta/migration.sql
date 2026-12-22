-- As marcas passam a ser escritas como a casa as escreve: OKEY e LOV CLUB.
-- O nome e o que a ficha, a pasta e o catalogo guardam (marcaPorNome ja ignora
-- a caixa, entao nada deixa de achar a marca no meio da troca).
UPDATE "Pasta" SET "marca" = 'OKEY' WHERE "marca" = 'Okey';
UPDATE "Pasta" SET "marca" = 'LOV CLUB' WHERE "marca" = 'Lov Club';
UPDATE "PrecoCostura" SET "marca" = 'OKEY' WHERE "marca" = 'Okey';
UPDATE "PrecoCostura" SET "marca" = 'LOV CLUB' WHERE "marca" = 'Lov Club';
UPDATE "PrecoVenda" SET "marca" = 'OKEY' WHERE "marca" = 'Okey';
UPDATE "PrecoVenda" SET "marca" = 'LOV CLUB' WHERE "marca" = 'Lov Club';
