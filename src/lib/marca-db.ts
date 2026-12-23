import { prisma } from "@/lib/db";

/** A cor que a ultima pasta deu a cada marca, pelo nome da marca. */
export async function coresDasMarcas(): Promise<Map<string, string>> {
  const linhas = await prisma.corDaMarca.findMany();
  return new Map(linhas.map((l) => [l.marca, l.cor]));
}
