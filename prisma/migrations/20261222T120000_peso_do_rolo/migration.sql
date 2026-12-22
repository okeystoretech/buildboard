-- O rolo ganha o peso da balanca. Nulo para os que ja existem: ninguem os
-- pesou, e a etiqueta segue com a linha em branco para eles.
ALTER TABLE "RoloTecido" ADD COLUMN "pesoKg" DECIMAL(8,3);
