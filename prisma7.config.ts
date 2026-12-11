import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// O Prisma 7 nao le .env sozinho e o template dele manda instalar dotenv. O
// Node 24 ja faz isso nativamente. Opcional de proposito: em CI nao ha .env e
// o DATABASE_URL vem do ambiente.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx --env-file-if-exists=.env prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
