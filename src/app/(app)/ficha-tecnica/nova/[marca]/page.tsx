import { notFound } from "next/navigation";
import { FichaPrototipo } from "@/components/ficha/ficha-prototipo";
import { rascunhoDaMarca } from "@/lib/ficha";
import { MARCAS, marcaPorSlug } from "@/lib/marcas";

export function generateStaticParams() {
  return MARCAS.map((m) => ({ marca: m.slug }));
}

export default async function Pagina({ params }: { params: Promise<{ marca: string }> }) {
  const { marca } = await params;
  const escolhida = marcaPorSlug(marca);
  if (!escolhida) notFound();

  return <FichaPrototipo chave={`rascunho:${escolhida.slug}`} inicial={rascunhoDaMarca(escolhida)} />;
}
