import { redirect } from "next/navigation";

// Sem marca nao ha ficha: a escolha acontece na lista, pelo botao.
export default function Pagina() {
  redirect("/ficha-tecnica");
}
