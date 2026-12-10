// Enquanto nao ha armazenamento de arquivo, o croqui vira data URL dentro do
// rascunho. Por isso a imagem e reduzida antes de entrar: foto de celular
// original estoura a cota do localStorage e o rascunho inteiro se perde.
// shortcut: croqui vive no navegador, nao em disco; trocar lerCroqui por upload
// de verdade quando houver armazenamento de arquivo.

export const LADO_MAXIMO = 1400;
export const BYTES_MAXIMOS = 2_000_000;

export function ehImagem(tipo: string): boolean {
  return tipo.startsWith("image/");
}

// Reduz pelo lado maior, mantendo a proporcao. Imagem menor que o limite nao
// e ampliada: croqui escaneado pequeno nao melhora ao esticar.
export function dimensoesReduzidas(
  largura: number,
  altura: number,
  maximo = LADO_MAXIMO,
): { largura: number; altura: number } {
  const maior = Math.max(largura, altura);
  if (maior <= maximo || maior === 0) return { largura, altura };
  const fator = maximo / maior;
  return { largura: Math.round(largura * fator), altura: Math.round(altura * fator) };
}

// Nome do arquivo sem extensao vira o alt. Nao e descricao de verdade, mas e
// melhor que alt vazio para quem usa leitor de tela.
export function altDoArquivo(nome: string): string {
  const limpo = nome.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return limpo === "" ? "Croqui anexado" : `Croqui ${limpo}`;
}

export async function lerCroqui(arquivo: File): Promise<{ url: string; alt: string }> {
  if (!ehImagem(arquivo.type)) throw new Error("Só imagem entra no croqui (PNG, JPG ou WEBP).");

  const bitmap = await createImageBitmap(arquivo);
  const { largura, altura } = dimensoesReduzidas(bitmap.width, bitmap.height);
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext("2d");
  if (ctx === null) throw new Error("Este navegador não conseguiu processar a imagem.");
  // JPEG nao tem transparencia: sem o fundo branco, PNG transparente sai preto.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  ctx.drawImage(bitmap, 0, 0, largura, altura);
  bitmap.close();

  const url = tela.toDataURL("image/jpeg", 0.82);
  if (url.length > BYTES_MAXIMOS) throw new Error("Imagem grande demais para guardar no navegador.");
  return { url, alt: altDoArquivo(arquivo.name) };
}

// Colagem e arrastar entregam lista de itens; pega a primeira imagem de cada.
export function primeiraImagem(arquivos: ArrayLike<File> | null | undefined): File | null {
  if (!arquivos) return null;
  for (let i = 0; i < arquivos.length; i++) {
    const a = arquivos[i];
    if (a && ehImagem(a.type)) return a;
  }
  return null;
}
