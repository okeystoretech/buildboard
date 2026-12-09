import { redirect } from "next/navigation";
import { ROTA_INICIAL } from "@/lib/nav";

export default function Raiz() {
  redirect(ROTA_INICIAL);
}
