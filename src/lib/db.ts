import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Sem valor padrao de fallback (stack-base 6): faltando a variavel, falha aqui
// com o nome dela em vez de um erro de conexao opaco na primeira consulta.
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL ausente: o banco nao tem endereco.");

// Em dev o Next recarrega o modulo a cada edicao. Sem guardar no global, cada
// recarga abriria um pool novo ate o Postgres recusar conexao.
const g = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = g.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

if (process.env.NODE_ENV !== "production") g.prisma = prisma;
