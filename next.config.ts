import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // O padrao de Server Action e 1 MB e o croqui sobe por ela: foto de
    // celular passa disso com folga e seria recusada no meio do caminho.
    serverActions: { bodySizeLimit: "12mb" },
  },
  // Sem isto o rastreador do standalone copia os croquis para dentro da
  // imagem do container no build.
  outputFileTracingExcludes: { "**/*": ["./uploads/**"] },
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
};

export default nextConfig;
