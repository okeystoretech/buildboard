import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// Pasta por fase, nao uma so. next build e next dev disputam .next: um build
// com o dev ligado deixa o dev servindo erro de prerender que nao existe no
// codigo, e a pessoa vai depurar codigo que esta certo. next start cai no
// mesmo .next-build que o build escreveu, entao nada muda para o deploy.
// Fase em vez de variavel de ambiente: assim vale em qualquer shell, sem
// cross-env e sem mudar os scripts do package.json.
const configPorFase = (fase: string): NextConfig => ({
  distDir: fase === PHASE_DEVELOPMENT_SERVER ? ".next" : ".next-build",
  cacheComponents: true,
  partialPrefetching: true,
  reactStrictMode: true,
  poweredByHeader: false,
  // O next dev imprime os argumentos de toda Server Action no terminal, e a
  // senha do login e a do administrador (exclusoes) sao argumentos: sairiam em
  // texto puro no log de quem roda o servidor.
  logging: { serverFunctions: false },
  experimental: {
    // O padrao de Server Action e 1 MB e o croqui sobe por ela: foto de
    // celular passa disso com folga e seria recusada no meio do caminho.
    serverActions: { bodySizeLimit: "12mb" },
  },
  // sharp e binario nativo: empacota-lo quebra: o Node o resolve em runtime.
  serverExternalPackages: ["sharp"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
        ],
      },
    ];
  },
});

export default configPorFase;
