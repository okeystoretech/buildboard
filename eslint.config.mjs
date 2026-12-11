import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // next build escreve aqui para nao atropelar o .next do next dev; os
    // chunks gerados nao sao nossos para corrigir.
    ".next-build/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/**",
    "prisma/migrations/**",
    // Codigo gerado pelo prisma: nao e nosso para corrigir, e um padrao novo
    // numa versao futura travaria o repositorio sem motivo.
    "src/generated/**",
  ]),
]);

export default eslintConfig;
