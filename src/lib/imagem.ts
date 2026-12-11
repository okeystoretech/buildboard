// Ajudas do croqui no lado do cliente. O arquivo nao e mais convertido aqui:
// ele sobe para o servidor, que o processa com sharp e grava em disco
// (src/lib/croqui-arquivo.ts). Reduzir no navegador antes nao pagava — o
// servidor redimensiona de qualquer forma, e era mais codigo para manter.

export function ehImagem(tipo: string): boolean {
  return tipo.startsWith("image/");
}

// Nome do arquivo sem extensao vira o alt. Nao e descricao de verdade, mas e
// melhor que alt vazio para quem usa leitor de tela.
export function altDoArquivo(nome: string, rotulo = "croqui"): string {
  const limpo = nome.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  // Maiuscula na primeira letra: o alt e frase, e o rotulo vem em minuscula
  // porque tambem entra no meio das dicas da barra.
  const inicio = rotulo.charAt(0).toUpperCase() + rotulo.slice(1);
  return limpo === "" ? `${inicio} anexado` : `${inicio} ${limpo}`;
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
