// As duas corridas do quadro que o codigo sozinho nao fechava (22/12/2026):
//
// 1. Dois quadros criados no mesmo instante num sistema sem porta de entrada
//    contavam zero portas os dois, e os dois nasciam marcados.
// 2. Um lote movido para uma coluna no mesmo instante em que outra pessoa a
//    apagava ficava apontando para coluna nenhuma — e sumia do quadro.
//
// Quem fecha as duas e o banco: o indice `uma_porta_de_entrada` e a chave
// `OrdemProducao_etapa_fkey`. Este portao prova a trava direto no banco e
// depois corre as funcoes de verdade em paralelo, conferindo que ninguem
// recebe erro do banco no lugar de frase e que nada fica orfao.
//
// Roda no banco de verdade, como o de ordens, e devolve tudo na limpeza —
// inclusive a porta da casa, que ele tira por alguns instantes.
import { CONTEUDO_VAZIO } from "@/lib/conteudo";
import { prisma } from "@/lib/db";
import { apagarEtapa, criarEtapa, criarOrdem, criarQuadro, listarEtapas, moverOrdem } from "@/lib/ordens-db";

const falhas: string[] = [];
const PREFIXO = "__portao_corrida_";
const VOLTAS = 8;
const criados: { ordens: string[]; porta: string | null } = { ordens: [], porta: null };

const codigo = (erro: unknown) =>
  typeof erro === "object" && erro !== null && "code" in erro ? String(erro.code) : String(erro);

const limpar = async () => {
  await prisma.ordemProducao.deleteMany({ where: { numero: { in: criados.ordens } } });
  await prisma.etapaProducao.deleteMany({ where: { quadro: { nome: { startsWith: PREFIXO } } } });
  await prisma.quadro.deleteMany({ where: { nome: { startsWith: PREFIXO } } });
  if (criados.porta !== null) {
    await prisma.etapaProducao.updateMany({ where: { recebeFicha: true }, data: { recebeFicha: false } });
    // updateMany: no CI a porta guardada e a do quadro A, que ja saiu acima.
    await prisma.etapaProducao.updateMany({ where: { id: criados.porta }, data: { recebeFicha: true } });
  }
};

async function main() {
  // Sobra de uma rodada que morreu no meio sem limpar.
  await limpar();

  // --- A trava no banco, sem passar pelas funcoes -------------------------
  const quadroA = await criarQuadro(`${PREFIXO}A`);
  if (!quadroA.ok) throw new Error(`criarQuadro recusou o quadro de teste: ${quadroA.erros.join(" ")}`);
  const colunas = await listarEtapas(quadroA.id);
  const portaDaCasa = await prisma.etapaProducao.findFirst({ where: { recebeFicha: true }, select: { id: true } });

  if (portaDaCasa !== null) {
    try {
      // A segunda coluna: no banco do CI, sem porta, a primeira do A ja e ela.
      await prisma.etapaProducao.update({ where: { id: colunas[1].id }, data: { recebeFicha: true } });
      falhas.push("o banco aceitou uma segunda porta de entrada");
      await prisma.etapaProducao.update({ where: { id: colunas[1].id }, data: { recebeFicha: false } });
    } catch (erro) {
      if (codigo(erro) !== "P2002") falhas.push(`segunda porta recusada com ${codigo(erro)}, esperado P2002`);
    }
  }

  const lote = await criarOrdem({
    referencia: null,
    etapa: colunas[0].id,
    pecas: 1,
    oficina: "",
    conteudo: CONTEUDO_VAZIO,
    entregaEm: null,
  });
  if (!lote.ok) throw new Error(`criarOrdem recusou o lote de teste: ${lote.erros.join(" ")}`);
  criados.ordens.push(lote.numero);
  try {
    await prisma.ordemProducao.update({ where: { numero: lote.numero }, data: { etapa: "coluna-que-nao-existe" } });
    falhas.push("o banco aceitou um lote numa coluna que nao existe");
  } catch (erro) {
    if (codigo(erro) !== "P2003") falhas.push(`lote em coluna inexistente recusado com ${codigo(erro)}, esperado P2003`);
  }
  try {
    await prisma.etapaProducao.delete({ where: { id: colunas[0].id } });
    falhas.push("o banco apagou uma coluna com lote dentro");
  } catch (erro) {
    if (codigo(erro) !== "P2003") falhas.push(`coluna com lote apagada com ${codigo(erro)}, esperado P2003`);
  }

  // --- Corrida 1: dois quadros, sistema sem porta ------------------------
  // A porta da casa sai por instantes e volta na limpeza.
  criados.porta = portaDaCasa?.id ?? null;
  // Pool aquecido: com uma conexao so aberta, a segunda criacao espera abrir
  // outra e chega depois de a primeira terminar — e a corrida nao acontece.
  await Promise.all(Array.from({ length: 4 }, () => prisma.$executeRaw`select pg_sleep(0.05)`));
  for (let i = 0; i < VOLTAS; i++) {
    await prisma.etapaProducao.updateMany({ where: { recebeFicha: true }, data: { recebeFicha: false } });
    const par = await Promise.all([criarQuadro(`${PREFIXO}B${i}`), criarQuadro(`${PREFIXO}C${i}`)]);
    for (const r of par) {
      if (!r.ok) falhas.push(`volta ${i}: quadro criado junto com outro foi recusado: ${r.erros.join(" ")}`);
    }
    const portas = await prisma.etapaProducao.count({ where: { recebeFicha: true } });
    if (portas !== 1) falhas.push(`volta ${i}: dois quadros criados juntos deixaram ${portas} portas, esperado 1`);
    // Fora a cada volta: o teto de quadros do sistema e 20.
    await prisma.etapaProducao.deleteMany({ where: { quadro: { nome: { in: [`${PREFIXO}B${i}`, `${PREFIXO}C${i}`] } } } });
    await prisma.quadro.deleteMany({ where: { nome: { in: [`${PREFIXO}B${i}`, `${PREFIXO}C${i}`] } } });
  }
  // Mesmo nome ao mesmo tempo: uma passa, a outra recebe a frase do nome.
  await prisma.etapaProducao.updateMany({ where: { recebeFicha: true }, data: { recebeFicha: false } });
  const [d, e] = await Promise.all([criarQuadro(`${PREFIXO}D`), criarQuadro(`${PREFIXO}D`)]);
  const okD = [d, e].filter((r) => r.ok).length;
  const recusaNome = [d, e].some((r) => !r.ok && r.erros.some((m) => m.includes("Já existe um quadro")));
  if (okD !== 1 || !recusaNome) falhas.push("dois quadros de mesmo nome criados juntos nao deram um aceito e uma recusa pelo nome");

  // --- Corrida 2: mover o lote para a coluna que esta sendo apagada -------
  const fila = await listarEtapas(quadroA.id);
  const ficar = fila[0].id;
  const resultados = { moveu: 0, apagou: 0, recusas: new Set<string>() };
  for (let i = 0; i < VOLTAS; i++) {
    const nova = await criarEtapa(quadroA.id, { rotulo: `Corrida ${i}`, cor: fila[0].cor, recebeFicha: false, encerra: false });
    if (!nova.ok) throw new Error(`criarEtapa recusou a coluna de teste: ${nova.erros.join(" ")}`);
    const [mov, apg] = await Promise.all([moverOrdem(lote.numero, nova.id), apagarEtapa(nova.id, ficar)]);
    if (mov.ok) resultados.moveu++;
    else mov.erros.forEach((m) => resultados.recusas.add(m));
    if (apg.ok) resultados.apagou++;
    else {
      apg.erros.forEach((m) => resultados.recusas.add(m));
      // A coluna ficou: o lote pode estar nela, e a proxima volta precisa
      // dele de volta na primeira.
      await moverOrdem(lote.numero, ficar);
      await apagarEtapa(nova.id, ficar);
    }
    const onde = await prisma.ordemProducao.findUnique({ where: { numero: lote.numero }, select: { etapa: true } });
    if (onde === null || (await prisma.etapaProducao.count({ where: { id: onde.etapa } })) === 0) {
      falhas.push(`volta ${i}: o lote ficou numa coluna que nao existe`);
    }
  }
  const frases = ["Esta coluna não existe mais.", "Tente apagar a coluna de novo."];
  for (const m of resultados.recusas) {
    if (!frases.some((f) => m.includes(f))) falhas.push(`recusa inesperada na corrida de mover e apagar: ${m}`);
  }
  return resultados;
}

main()
  .then(async (r) => {
    await limpar();
    await prisma.$disconnect();
    if (falhas.length > 0) {
      console.error(`corrida-quadro:\n  ${falhas.join("\n  ")}`);
      process.exit(1);
    }
    console.log(
      `corrida-quadro: o banco recusa a segunda porta de entrada (P2002), o lote em coluna que nao existe e a coluna apagada com lote dentro (P2003); dois quadros criados juntos num sistema sem porta deixam uma so, dois de mesmo nome deixam um e a frase do nome; e em ${VOLTAS} corridas de mover o lote para a coluna que outra pessoa apaga (moveu ${r.moveu}, apagou ${r.apagou}, ${r.recusas.size} frase(s) de recusa) o lote nunca ficou orfao nem recebeu erro do banco. Conferido contra o banco, sem residuo e com a porta da casa de volta.`,
    );
  })
  .catch(async (erro) => {
    await limpar().catch(() => {});
    await prisma.$disconnect();
    for (const f of falhas) console.error(`  - ${f}`);
    console.error("corrida-quadro: erro inesperado", erro);
    process.exit(1);
  });
