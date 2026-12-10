import { notFound } from "next/navigation";
import { FichaPrototipo } from "@/components/ficha/ficha-prototipo";
import { buscarFicha, FICHAS } from "@/lib/ficha";

export function generateStaticParams() {
  return FICHAS.map((f) => ({ referencia: f.referencia }));
}

export default async function Pagina({ params }: { params: Promise<{ referencia: string }> }) {
  const { referencia } = await params;
  const ficha = buscarFicha(referencia);
  if (!ficha) notFound();
  return <FichaPrototipo chave={`ficha:${ficha.referencia}`} inicial={ficha} />;
}
