// Gerador de QR Code ISO/IEC 18004 (Byte Mode, nivel de correcao M, versoes 1 a 10)
// em TypeScript puro, sem dependencias externas nem chamadas de rede.
// Pensado para etiquetas de rolo impressas em A4 e leitura por camera ou leitor optico.

const POLINOMIO_GF = 0x11d;
const FORMATO_MASCARA_XOR = 0x5412;
const FORMATO_GERADOR_BCH = 0x537;
const VERSAO_GERADOR_BCH = 0x1f25;
// Nivel M (15% de recuperacao): indicador de 2 bits = 0b00
const INDICADOR_ECC_M = 0b00;

type GrupoBlocos = {
  readonly quantidade: number;
  readonly dadosPorBloco: number;
};

type SpecVersaoM = {
  readonly versao: number;
  readonly totalDados: number;
  readonly eccPorBloco: number;
  readonly grupos: readonly GrupoBlocos[];
  readonly alinhamentos: readonly number[];
};

// Tabela ISO/IEC 18004 para Error Correction Level M (versoes 1 a 10).
// Suporta ate 213 bytes UTF-8 (~10x mais do que "BB-ROLO:6851").
const SPECS_VERSAO_M: readonly SpecVersaoM[] = [
  { versao: 1, totalDados: 16, eccPorBloco: 10, grupos: [{ quantidade: 1, dadosPorBloco: 16 }], alinhamentos: [] },
  { versao: 2, totalDados: 28, eccPorBloco: 16, grupos: [{ quantidade: 1, dadosPorBloco: 28 }], alinhamentos: [6, 18] },
  { versao: 3, totalDados: 44, eccPorBloco: 26, grupos: [{ quantidade: 1, dadosPorBloco: 44 }], alinhamentos: [6, 22] },
  { versao: 4, totalDados: 64, eccPorBloco: 18, grupos: [{ quantidade: 2, dadosPorBloco: 32 }], alinhamentos: [6, 26] },
  { versao: 5, totalDados: 86, eccPorBloco: 24, grupos: [{ quantidade: 2, dadosPorBloco: 43 }], alinhamentos: [6, 30] },
  { versao: 6, totalDados: 108, eccPorBloco: 16, grupos: [{ quantidade: 4, dadosPorBloco: 27 }], alinhamentos: [6, 34] },
  { versao: 7, totalDados: 124, eccPorBloco: 18, grupos: [{ quantidade: 4, dadosPorBloco: 31 }], alinhamentos: [6, 22, 38] },
  {
    versao: 8,
    totalDados: 154,
    eccPorBloco: 22,
    grupos: [
      { quantidade: 2, dadosPorBloco: 38 },
      { quantidade: 2, dadosPorBloco: 39 },
    ],
    alinhamentos: [6, 24, 42],
  },
  {
    versao: 9,
    totalDados: 182,
    eccPorBloco: 22,
    grupos: [
      { quantidade: 3, dadosPorBloco: 36 },
      { quantidade: 2, dadosPorBloco: 37 },
    ],
    alinhamentos: [6, 26, 46],
  },
  {
    versao: 10,
    totalDados: 216,
    eccPorBloco: 26,
    grupos: [
      { quantidade: 4, dadosPorBloco: 43 },
      { quantidade: 1, dadosPorBloco: 44 },
    ],
    alinhamentos: [6, 28, 50],
  },
];

// ---------------------------------------------------------------------------
// Aritmetica de Galois GF(256) com polinomio primitivo x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
// ---------------------------------------------------------------------------

function multiplicarGF(a: number, b: number): number {
  let resultado = 0;
  let x = a;
  let y = b;
  for (let i = 0; i < 8; i += 1) {
    if ((y & 1) !== 0) resultado ^= x;
    const estouro = (x & 0x80) !== 0;
    x = (x << 1) & 0xff;
    if (estouro) x ^= POLINOMIO_GF & 0xff;
    y >>>= 1;
  }
  return resultado;
}

/** Polinomio gerador Reed-Solomon de grau `grau`, omitindo o coeficiente lider 1. */
function geradorReedSolomon(grau: number): Uint8Array {
  const coefs = new Uint8Array(grau);
  coefs[grau - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grau; i += 1) {
    for (let j = 0; j < grau; j += 1) {
      coefs[j] = multiplicarGF(coefs[j], raiz);
      if (j + 1 < grau) coefs[j] ^= coefs[j + 1];
    }
    raiz = multiplicarGF(raiz, 0x02);
  }
  return coefs;
}

/** Resto da divisao polinomial de `dados` pelo gerador RS (bytes de correcao de erro). */
function calcularEccReedSolomon(dados: Uint8Array, gerador: Uint8Array): Uint8Array {
  const resto = new Uint8Array(gerador.length);
  for (let i = 0; i < dados.length; i += 1) {
    const fator = dados[i] ^ resto[0];
    for (let j = 0; j < resto.length - 1; j += 1) {
      resto[j] = resto[j + 1];
    }
    resto[resto.length - 1] = 0;
    for (let j = 0; j < gerador.length; j += 1) {
      resto[j] ^= multiplicarGF(gerador[j], fator);
    }
  }
  return resto;
}

// ---------------------------------------------------------------------------
// Codificacao de bits (Byte Mode) e intercalacao de blocos
// ---------------------------------------------------------------------------

function bitsContagemByte(versao: number): number {
  return versao <= 9 ? 8 : 16;
}

function escolherVersao(qtdBytes: number): SpecVersaoM {
  for (const spec of SPECS_VERSAO_M) {
    const bitsCabecalho = 4 + bitsContagemByte(spec.versao);
    const capacidadeBytes = Math.floor((spec.totalDados * 8 - bitsCabecalho) / 8);
    if (qtdBytes <= capacidadeBytes) return spec;
  }
  throw new Error(`Texto longo demais para QR Code (máximo 213 bytes, recebido ${qtdBytes}).`);
}

function codificarDadosByteMode(bytes: Uint8Array, spec: SpecVersaoM): Uint8Array {
  const bits: number[] = [];
  const anexar = (valor: number, largura: number) => {
    for (let i = largura - 1; i >= 0; i -= 1) {
      bits.push((valor >>> i) & 1);
    }
  };

  // Modo Byte: 0100
  anexar(0b0100, 4);
  anexar(bytes.length, bitsContagemByte(spec.versao));
  for (let i = 0; i < bytes.length; i += 1) {
    anexar(bytes[i], 8);
  }

  const capacidadeBits = spec.totalDados * 8;
  // Terminador (ate 4 zeros)
  const terminador = Math.min(4, capacidadeBits - bits.length);
  anexar(0, terminador);

  // Alinhamento em multiplo de 8 bits
  while (bits.length % 8 !== 0) bits.push(0);

  // Bytes de preenchimento alternados 0xEC e 0x11
  const padBytes = [0xec, 0x11];
  let idxPad = 0;
  while (bits.length < capacidadeBits) {
    anexar(padBytes[idxPad], 8);
    idxPad = 1 - idxPad;
  }

  const saida = new Uint8Array(spec.totalDados);
  for (let i = 0; i < spec.totalDados; i += 1) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) {
      b = (b << 1) | bits[i * 8 + j];
    }
    saida[i] = b;
  }
  return saida;
}

function montarFluxoFinal(dados: Uint8Array, spec: SpecVersaoM): Uint8Array {
  const gerador = geradorReedSolomon(spec.eccPorBloco);
  const blocosDados: Uint8Array[] = [];
  const blocosEcc: Uint8Array[] = [];

  let offset = 0;
  let maxDadosBloco = 0;
  for (const grupo of spec.grupos) {
    for (let i = 0; i < grupo.quantidade; i += 1) {
      const fatia = dados.slice(offset, offset + grupo.dadosPorBloco);
      offset += grupo.dadosPorBloco;
      blocosDados.push(fatia);
      blocosEcc.push(calcularEccReedSolomon(fatia, gerador));
      if (grupo.dadosPorBloco > maxDadosBloco) maxDadosBloco = grupo.dadosPorBloco;
    }
  }

  const totalBytes = spec.totalDados + blocosEcc.length * spec.eccPorBloco;
  const resultado = new Uint8Array(totalBytes);
  let pos = 0;

  // Intercala bytes de dados
  for (let col = 0; col < maxDadosBloco; col += 1) {
    for (const bloco of blocosDados) {
      if (col < bloco.length) {
        resultado[pos] = bloco[col];
        pos += 1;
      }
    }
  }

  // Intercala bytes de correcao de erro
  for (let col = 0; col < spec.eccPorBloco; col += 1) {
    for (const ecc of blocosEcc) {
      resultado[pos] = ecc[col];
      pos += 1;
    }
  }

  return resultado;
}

// ---------------------------------------------------------------------------
// Construcao da matriz, padroes de funcao, format/version info e mascaras
// ---------------------------------------------------------------------------

function criarGrade(tamanho: number): boolean[][] {
  return Array.from({ length: tamanho }, () => Array<boolean>(tamanho).fill(false));
}

function clonarGrade(grade: readonly (readonly boolean[])[]): boolean[][] {
  return grade.map((linha) => [...linha]);
}

function desenharPadroesFuncao(
  modulos: boolean[][],
  ehFuncao: boolean[][],
  spec: SpecVersaoM,
) {
  const tamanho = modulos.length;
  const definir = (y: number, x: number, escuro: boolean) => {
    if (y >= 0 && y < tamanho && x >= 0 && x < tamanho) {
      modulos[y][x] = escuro;
      ehFuncao[y][x] = true;
    }
  };

  // Timing patterns (linha 6 e coluna 6)
  for (let i = 0; i < tamanho; i += 1) {
    definir(6, i, i % 2 === 0);
    definir(i, 6, i % 2 === 0);
  }

  // Finder patterns (7x7) + separadores brancos (borda 9x9 ao redor do centro)
  const centrosFinder = [
    [3, 3],
    [3, tamanho - 4],
    [tamanho - 4, 3],
  ] as const;
  for (const [cy, cx] of centrosFinder) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const dist = Math.max(Math.abs(dy), Math.abs(dx));
        definir(cy + dy, cx + dx, dist !== 2 && dist !== 4);
      }
    }
  }

  // Alignment patterns (5x5)
  const coords = spec.alinhamentos;
  for (let i = 0; i < coords.length; i += 1) {
    for (let j = 0; j < coords.length; j += 1) {
      // Nao sobrepoe os 3 finder patterns nos cantos
      const ehCantoFinder =
        (i === 0 && j === 0) ||
        (i === 0 && j === coords.length - 1) ||
        (i === coords.length - 1 && j === 0);
      if (ehCantoFinder) continue;
      const cy = coords[i];
      const cx = coords[j];
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const dist = Math.max(Math.abs(dy), Math.abs(dx));
          definir(cy + dy, cx + dx, dist !== 1);
        }
      }
    }
  }

  // Reserva areas de format info (preenchidas depois com a mascara escolhida)
  for (let i = 0; i <= 5; i += 1) {
    definir(i, 8, false);
    definir(8, i, false);
  }
  definir(7, 8, false);
  definir(8, 8, false);
  definir(8, 7, false);
  for (let i = 0; i < 8; i += 1) {
    definir(8, tamanho - 1 - i, false);
  }
  for (let i = 0; i < 7; i += 1) {
    definir(tamanho - 1 - i, 8, false);
  }

  // Dark module obrigatorio: (4 * versao + 9, 8)
  definir(tamanho - 8, 8, true);

  // Version info (versoes >= 7)
  if (spec.versao >= 7) {
    let rem = spec.versao;
    for (let i = 0; i < 12; i += 1) {
      rem = (rem << 1) ^ ((rem >>> 11) * VERSAO_GERADOR_BCH);
    }
    const bitsVersao = (spec.versao << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const bit = ((bitsVersao >>> i) & 1) !== 0;
      const a = Math.floor(i / 3);
      const b = tamanho - 11 + (i % 3);
      definir(a, b, bit);
      definir(b, a, bit);
    }
  }
}

function escreverFormatInfo(modulos: boolean[][], mascara: number) {
  const tamanho = modulos.length;
  const dados = (INDICADOR_ECC_M << 3) | mascara;
  let rem = dados;
  for (let i = 0; i < 10; i += 1) {
    rem = (rem << 1) ^ ((rem >>> 9) * FORMATO_GERADOR_BCH);
  }
  const bits = ((dados << 10) | rem) ^ FORMATO_MASCARA_XOR;

  // Copia 1 (ao redor do finder superior-esquerdo)
  for (let i = 0; i <= 5; i += 1) modulos[i][8] = ((bits >>> i) & 1) !== 0;
  modulos[7][8] = ((bits >>> 6) & 1) !== 0;
  modulos[8][8] = ((bits >>> 7) & 1) !== 0;
  modulos[8][7] = ((bits >>> 8) & 1) !== 0;
  for (let i = 9; i < 15; i += 1) modulos[8][14 - i] = ((bits >>> i) & 1) !== 0;

  // Copia 2 (superior-direito e inferior-esquerdo)
  for (let i = 0; i < 8; i += 1) modulos[8][tamanho - 1 - i] = ((bits >>> i) & 1) !== 0;
  for (let i = 8; i < 15; i += 1) modulos[tamanho - 15 + i][8] = ((bits >>> i) & 1) !== 0;
}

function preencherDados(modulos: boolean[][], ehFuncao: readonly (readonly boolean[])[], fluxo: Uint8Array) {
  const tamanho = modulos.length;
  const totalBits = fluxo.length * 8;
  let indiceBit = 0;
  let subindo = true;

  for (let direita = tamanho - 1; direita >= 1; direita -= 2) {
    if (direita === 6) direita = 5;
    for (let passo = 0; passo < tamanho; passo += 1) {
      const y = subindo ? tamanho - 1 - passo : passo;
      for (let dx = 0; dx < 2; dx += 1) {
        const x = direita - dx;
        if (ehFuncao[y][x]) continue;
        let escuro = false;
        if (indiceBit < totalBits) {
          escuro = ((fluxo[indiceBit >>> 3] >>> (7 - (indiceBit & 7))) & 1) !== 0;
          indiceBit += 1;
        }
        modulos[y][x] = escuro;
      }
    }
    subindo = !subindo;
  }
}

function deveInverterMascara(mascara: number, y: number, x: number): boolean {
  switch (mascara) {
    case 0:
      return (y + x) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (y + x) % 3 === 0;
    case 4:
      return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5:
      return ((y * x) % 2) + ((y * x) % 3) === 0;
    case 6:
      return (((y * x) % 2) + ((y * x) % 3)) % 2 === 0;
    case 7:
      return (((y + x) % 2) + ((y * x) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function aplicarMascara(
  modulos: boolean[][],
  ehFuncao: readonly (readonly boolean[])[],
  mascara: number,
) {
  const tamanho = modulos.length;
  for (let y = 0; y < tamanho; y += 1) {
    for (let x = 0; x < tamanho; x += 1) {
      if (!ehFuncao[y][x] && deveInverterMascara(mascara, y, x)) {
        modulos[y][x] = !modulos[y][x];
      }
    }
  }
}

// 4 regras de penalidade ISO/IEC 18004 para escolher a mascara mais legivel
function calcularPenalidade(modulos: readonly (readonly boolean[])[]): number {
  const n = modulos.length;
  let penalidade = 0;

  // Regra 1: sequencias de 5 ou mais modulos da mesma cor em linhas e colunas
  for (let y = 0; y < n; y += 1) {
    let runCor = modulos[y][0];
    let runTam = 1;
    for (let x = 1; x < n; x += 1) {
      if (modulos[y][x] === runCor) {
        runTam += 1;
      } else {
        if (runTam >= 5) penalidade += 3 + (runTam - 5);
        runCor = modulos[y][x];
        runTam = 1;
      }
    }
    if (runTam >= 5) penalidade += 3 + (runTam - 5);
  }

  for (let x = 0; x < n; x += 1) {
    let runCor = modulos[0][x];
    let runTam = 1;
    for (let y = 1; y < n; y += 1) {
      if (modulos[y][x] === runCor) {
        runTam += 1;
      } else {
        if (runTam >= 5) penalidade += 3 + (runTam - 5);
        runCor = modulos[y][x];
        runTam = 1;
      }
    }
    if (runTam >= 5) penalidade += 3 + (runTam - 5);
  }

  // Regra 2: blocos 2x2 da mesma cor
  for (let y = 0; y < n - 1; y += 1) {
    for (let x = 0; x < n - 1; x += 1) {
      const c = modulos[y][x];
      if (c === modulos[y][x + 1] && c === modulos[y + 1][x] && c === modulos[y + 1][x + 1]) {
        penalidade += 3;
      }
    }
  }

  // Regra 3: padroes parecidos com finder (1:1:3:1:1 + 4 brancos de um lado)
  const temPadraoFinder = (linha: readonly boolean[], inicio: number): boolean => {
    const a =
      linha[inicio] &&
      !linha[inicio + 1] &&
      linha[inicio + 2] &&
      linha[inicio + 3] &&
      linha[inicio + 4] &&
      !linha[inicio + 5] &&
      linha[inicio + 6] &&
      !linha[inicio + 7] &&
      !linha[inicio + 8] &&
      !linha[inicio + 9] &&
      !linha[inicio + 10];
    const b =
      !linha[inicio] &&
      !linha[inicio + 1] &&
      !linha[inicio + 2] &&
      !linha[inicio + 3] &&
      linha[inicio + 4] &&
      !linha[inicio + 5] &&
      linha[inicio + 6] &&
      linha[inicio + 7] &&
      linha[inicio + 8] &&
      !linha[inicio + 9] &&
      linha[inicio + 10];
    return a || b;
  };

  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x <= n - 11; x += 1) {
      if (temPadraoFinder(modulos[y], x)) penalidade += 40;
    }
  }
  const coluna = new Array<boolean>(n);
  for (let x = 0; x < n; x += 1) {
    for (let y = 0; y < n; y += 1) coluna[y] = modulos[y][x];
    for (let y = 0; y <= n - 11; y += 1) {
      if (temPadraoFinder(coluna, y)) penalidade += 40;
    }
  }

  // Regra 4: equilibrio entre modulos escuros e claros
  let escuros = 0;
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      if (modulos[y][x]) escuros += 1;
    }
  }
  const total = n * n;
  const k = Math.floor(Math.abs(escuros * 20 - total * 10) / total);
  penalidade += k * 10;

  return penalidade;
}

// ---------------------------------------------------------------------------
// API publica
// ---------------------------------------------------------------------------

/** Codigo padronizado gravado no QR Code da etiqueta do rolo. */
export function codigoQrDoRolo(cpf: string): string {
  return `BB-ROLO:${cpf.trim().toUpperCase()}`;
}

/**
 * Gera a matriz booleana (true = modulo escuro) de um QR Code ISO/IEC 18004
 * em Byte Mode com correcao de erro nivel M.
 */
export function gerarMatrizQr(texto: string): boolean[][] {
  const bytes = new TextEncoder().encode(texto);
  const spec = escolherVersao(bytes.length);
  const tamanho = spec.versao * 4 + 17;

  const dados = codificarDadosByteMode(bytes, spec);
  const fluxo = montarFluxoFinal(dados, spec);

  const base = criarGrade(tamanho);
  const ehFuncao = criarGrade(tamanho);
  desenharPadroesFuncao(base, ehFuncao, spec);
  preencherDados(base, ehFuncao, fluxo);

  let melhorGrade = base;
  let menorPenalidade = Number.POSITIVE_INFINITY;

  for (let mascara = 0; mascara < 8; mascara += 1) {
    const candidata = clonarGrade(base);
    aplicarMascara(candidata, ehFuncao, mascara);
    escreverFormatInfo(candidata, mascara);
    const p = calcularPenalidade(candidata);
    if (p < menorPenalidade) {
      menorPenalidade = p;
      melhorGrade = candidata;
    }
  }

  return melhorGrade;
}

/**
 * Converte a matriz booleana em um unico caminho SVG (`d`) com corridas horizontais,
 * garantindo renderizacao vetorial nitida em tela e impressao A4 sem serrilhado.
 */
export function gerarPathQr(matriz: readonly (readonly boolean[])[]): string {
  const comandos: string[] = [];
  for (let y = 0; y < matriz.length; y += 1) {
    const linha = matriz[y];
    let x = 0;
    while (x < linha.length) {
      if (!linha[x]) {
        x += 1;
        continue;
      }
      const inicio = x;
      while (x < linha.length && linha[x]) x += 1;
      const largura = x - inicio;
      comandos.push(`M${inicio} ${y}h${largura}v1h-${largura}z`);
    }
  }
  return comandos.join("");
}
