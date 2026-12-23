import { connection } from "next/server";
import { coresDasMarcas } from "@/lib/marca-db";
import { cssDasMarcas } from "@/lib/pastas";

/**
 * As cores que as pastas deram as marcas, como variaveis no :root. Tudo que se
 * pinta na marca le essas variaveis (corDaMarca), entao trocar a cor numa
 * pasta muda a barra da marca, o card do quadro e a ficha sem cor de uma vez.
 * connection(): a cor e do banco, e prerenderizada ficaria a do build.
 */
export async function CoresDasMarcas() {
  await connection();
  const css = cssDasMarcas(await coresDasMarcas());
  return css === "" ? null : <style>{css}</style>;
}
