import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { CAMINHO_CROQUI } from "@/lib/croqui-caminho";

// O croqui vai para disco e o banco guarda so o caminho (stack-base 5 e 7).
// Em producao UPLOAD_DIR aponta para o volume persistente; sem ele, a pasta
// uploads/ do projeto, que ja esta no .gitignore e no .dockerignore.
export const PASTA = resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "uploads");
// turbopackIgnore aqui e nos join(): PASTA so existe em runtime, e sem isso
// o build tracaria o projeto inteiro (public/ e todo o fonte) para dentro do
// servidor. O volume de upload nao e conteudo do bundle.

export const LADO_MAXIMO = 1400;
export const BYTES_MAXIMOS = 12_000_000;
const FORMATOS = new Set(["jpeg", "png", "webp", "gif", "avif", "tiff"]);

// O nome e o sha256 do conteudo ja processado: a mesma imagem anexada duas
// vezes e um arquivo so, e renomear a ficha nao move arquivo nenhum.
const NOME = /^[0-9a-f]{64}\.webp$/;

// O nome vem da URL. Hex puro mais extensao fixa nao tem como sair da pasta,
// e qualquer outra coisa — ../, caminho absoluto, nome vazio — e recusada
// antes de virar caminho.
export function caminhoDoCroqui(nome: string): string | null {
  return NOME.test(nome) ? join(/*turbopackIgnore: true*/ PASTA, nome) : null;
}

export async function salvarCroqui(entrada: Uint8Array): Promise<{ url: string }> {
  if (entrada.byteLength === 0) throw new Error("Arquivo vazio.");
  if (entrada.byteLength > BYTES_MAXIMOS) throw new Error("Imagem acima de 12 MB.");

  // limitInputPixels trava a bomba de descompressao: um PNG de poucos KB pode
  // declarar dimensoes gigantes e estourar a memoria do servidor ao decodificar.
  const imagem = sharp(entrada, { limitInputPixels: 50_000_000 });
  const meta = await imagem.metadata();
  if (!FORMATOS.has(meta.format ?? "")) throw new Error("Só imagem entra no croqui (PNG, JPG ou WEBP).");

  const processada = await imagem
    // rotate() sem argumento aplica a orientacao do EXIF: foto de celular
    // entraria deitada sem isto.
    .rotate()
    .resize(LADO_MAXIMO, LADO_MAXIMO, { fit: "inside", withoutEnlargement: true })
    // Croqui com transparencia sai preto no papel; o fundo da folha e branco.
    .flatten({ background: "#ffffff" })
    .webp({ quality: 82 })
    .toBuffer();

  const nome = `${createHash("sha256").update(processada).digest("hex")}.webp`;
  await mkdir(PASTA, { recursive: true });
  const destino = join(/*turbopackIgnore: true*/ PASTA, nome);
  // Conteudo igual, arquivo igual: reescrever seria o mesmo byte a byte.
  if (!existsSync(destino)) await writeFile(destino, processada);

  const url = `/croqui/${nome}`;
  // O que sai daqui tem que passar no mesmo schema que a ficha usa; se os
  // dois formatos divergirem, o upload funciona e a gravacao recusa depois.
  if (!CAMINHO_CROQUI.test(url)) throw new Error("Caminho de croqui fora do formato aceito pela ficha.");
  return { url };
}
