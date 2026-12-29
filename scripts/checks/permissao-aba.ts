// Quem nao tem a aba nao grava a aba.
//
// Ver a aba que nao se tem foi decidido como aceitavel: a ficha inteira desce
// para o navegador. Desde 14/12 a tela nem esconde mais — a aba aparece e
// nasce bloqueada, porque quem abre a ficha precisa ver a peca inteira.
// Grava-la e que nao se pode. A Server Action e endpoint publico, e a tela manda a ficha inteira de
// volta a cada Salvar — inclusive as abas que ela nem desenhou. Sem esta
// regra, quem so tem a Ficha Operacional reescreve o Pre Custo de qualquer
// peca com uma chamada forjada, e nada na tela diria que aconteceu.
//
// O risco e de perda silenciosa dos dois lados: proteger demais apagaria o
// trabalho de quem gravou legitimamente, proteger de menos deixaria qualquer
// um reescrever o que nao ve.
import {
  ABAS_FICHA,
  AVIAMENTO_VAZIO,
  CAMPOS_POR_ABA,
  FICHA_EXEMPLO,
  FichaTecnicaSchema,
  fundirPorAba,
  type AbaFicha,
  type FichaTecnica,
} from "@/lib/ficha";
import { acharFicha, gravarFicha } from "@/lib/ficha-db";
import { prisma } from "@/lib/db";
import { ler } from "../ler";

const REF = "__portao_aba_a__";
const PASTA = "__portao_aba_pasta__";
const falhas: string[] = [];
const TODAS = ABAS_FICHA.map((a) => a.id);
const ficha = (extra: Partial<FichaTecnica> = {}): FichaTecnica => ({ ...FICHA_EXEMPLO, referencia: REF, colecao: PASTA, ...extra });

const limpar = async () => {
  // O lote que a ficha abriu sai antes dela: a referencia e SetNull, e apagar
  // so a ficha deixaria card sem referencia no quadro da casa.
  await prisma.ordemProducao.deleteMany({ where: { referencia: { startsWith: "__portao_aba_" } } });
  await prisma.ficha.deleteMany({ where: { referencia: { startsWith: "__portao_aba_" } } });
  await prisma.pasta.deleteMany({ where: { nome: { startsWith: "__portao_aba_" } } });
};

async function main() {
  // 1. Todo campo da ficha tem dono, e todo dono e uma aba de verdade. Campo
  // novo sem aba reprova aqui em vez de nascer gravavel por qualquer um.
  const campos = Object.keys(FichaTecnicaSchema.shape);
  for (const campo of campos) {
    const donos = (CAMPOS_POR_ABA as Record<string, readonly AbaFicha[] | undefined>)[campo];
    if (donos === undefined || donos.length === 0) {
      falhas.push(`o campo "${campo}" da ficha nao tem aba dona: ele ficaria gravavel por qualquer perfil`);
      continue;
    }
    for (const a of donos) {
      if (!TODAS.includes(a)) falhas.push(`o campo "${campo}" aponta para a aba "${a}", que nao existe`);
    }
  }
  for (const campo of Object.keys(CAMPOS_POR_ABA)) {
    if (!campos.includes(campo)) falhas.push(`CAMPOS_POR_ABA lista "${campo}", que nao e campo da ficha`);
  }

  // 2. A fusao, campo a campo.
  const gravada = ficha({ descricao: "Gravada", materiasPrimas: [{ nome: "Tecido", quantidade: 2, valor: 10 }] });
  const enviada = ficha({ descricao: "Enviada", materiasPrimas: [{ nome: "Invasor", quantidade: 9, valor: 99 }] });

  const tudo = fundirPorAba(gravada, enviada, TODAS);
  if (tudo.descricao !== "Enviada" || tudo.materiasPrimas[0]?.nome !== "Invasor") {
    falhas.push("quem tem todas as abas nao conseguiu gravar: a protecao virou prisao");
  }

  // Sem o Pre Custo: a descricao (aba 1) muda, as materias-primas ficam.
  const semCusto = fundirPorAba(gravada, enviada, ["prototipo"]);
  if (semCusto.descricao !== "Enviada") falhas.push("a aba que a pessoa tem deixou de ser gravavel");
  if (semCusto.materiasPrimas[0]?.nome !== "Tecido" || semCusto.materiasPrimas.length !== 1) {
    falhas.push("quem nao tem o Pre Custo reescreveu as materias-primas da peca");
  }
  // E o contrario: so o Pre Custo.
  const soCusto = fundirPorAba(gravada, enviada, ["pre-custo"]);
  if (soCusto.descricao !== "Gravada") falhas.push("quem so tem o Pre Custo reescreveu a aba 1");
  if (soCusto.materiasPrimas[0]?.nome !== "Invasor") falhas.push("quem tem o Pre Custo nao conseguiu grava-lo");

  // Ficha nova passa inteira. A regra e contra SOBRESCREVER o trabalho de uma
  // aba que a pessoa nao alcanca, e numa criacao nao ha trabalho de ninguem
  // para destruir. Aplicada aqui, ela barrava quem nao tem a aba 1: a
  // referencia e a marca vem prontas da pasta, nascem naquela aba, e sem elas
  // a ficha nova nao passa no schema.
  const nova = fundirPorAba(null, enviada, ["operacional"]);
  if (nova.referencia !== enviada.referencia || nova.descricao !== enviada.descricao) {
    falhas.push("ficha nova perdeu os campos da aba 1: quem nao a tem nao consegue criar ficha nenhuma");
  }
  if (nova.materiasPrimas[0]?.nome !== "Invasor") falhas.push("ficha nova perdeu o que quem a criou mandou");

  // O croqui tem duas donas: troca-se na aba 1 e na Ficha Tecnica. E a mesma
  // imagem da mesma peca, e duas discordariam.
  const comCroqui = ficha({ croqui: { url: "/croqui/" + "a".repeat(64) + ".webp", alt: "novo" } });
  if (fundirPorAba(gravada, comCroqui, ["tecnica"]).croqui?.alt !== "novo") {
    falhas.push("a Ficha Tecnica nao consegue trocar o croqui, e a tela dela oferece isso");
  }
  if (fundirPorAba(gravada, comCroqui, ["operacional"]).croqui?.alt === "novo") {
    falhas.push("quem nao tem nem a aba 1 nem a Ficha Tecnica trocou o croqui");
  }

  // 3. As medidas sao uma lista so para duas abas: `valores` e da aba Medidas,
  // `moldeCm` e da Imagens e Medidas do Molde. Quem tem a segunda acerta o molde das
  // linhas que existem, e nada mais.
  const linha = (codigo: string, nome: string, cm: number, molde: number) => ({
    grupo: "pronta" as const,
    codigo,
    nome,
    toleranciaCm: 1,
    valores: { "36": cm, "38": cm + 4, "40": cm + 8 },
    moldeCm: molde,
  });
  const linhas = [linha("8", "Busto", 90, 45), linha("9", "Cintura", 70, 35)];
  const comMedidas = ficha({ medidas: linhas });
  const mexidas = ficha({
    medidas: [
      { ...linhas[0], nome: "Renomeado", valores: { "36": 1, "38": 1, "40": 1 }, moldeCm: 99 },
      linhas[1],
    ],
  });
  const soMolde = fundirPorAba(comMedidas, mexidas, ["imagens"]);
  if (soMolde.medidas[0]?.moldeCm !== 99) falhas.push("quem tem Medidas do Molde nao conseguiu gravar o moldeCm");
  if (soMolde.medidas[0]?.nome !== "Busto" || soMolde.medidas[0]?.valores["36"] !== 90) {
    falhas.push("quem so tem Medidas do Molde reescreveu o que foi medido na peca");
  }
  // Lista de outro tamanho e sinal de que a pessoa mexeu no que nao podia:
  // acrescentar ou tirar linha e da aba Medidas. O perigo nao e a contagem, e
  // o pareamento — casada pela posicao, uma lista encurtada poria o molde da
  // Cintura na linha do Busto, e o numero errado nao parece errado.
  const comLinhaNova = ficha({ medidas: [...linhas, linha("10", "Quadril", 96, 48)] });
  const encurtada = ficha({ medidas: [{ ...linhas[1], moldeCm: 99 }] });
  const comEncurtada = fundirPorAba(comMedidas, encurtada, ["imagens"]);
  if (comEncurtada.medidas.length !== 2) {
    falhas.push("quem so tem Medidas do Molde tirou linha da lista de medidas");
  }
  if (comEncurtada.medidas[0]?.moldeCm !== 45 || comEncurtada.medidas[1]?.moldeCm !== 35) {
    falhas.push("lista encurtada pareou o molde com a linha errada: o Busto ficou com o molde da Cintura");
  }
  if (fundirPorAba(comMedidas, comLinhaNova, ["imagens"]).medidas.length !== 2) {
    falhas.push("quem so tem Medidas do Molde acrescentou linha a lista de medidas");
  }
  if (fundirPorAba(comMedidas, comLinhaNova, ["medidas"]).medidas.length !== 3) {
    falhas.push("quem tem a aba Medidas nao conseguiu acrescentar linha");
  }
  if (fundirPorAba(comMedidas, mexidas, ["prototipo"]).medidas[0]?.moldeCm !== 45) {
    falhas.push("quem nao tem nenhuma das duas abas de medida mexeu nelas");
  }

  // 4. Contra o banco: o caminho inteiro, com o schema e o Postgres no meio.
  await limpar();
  const pasta = await prisma.pasta.create({ data: { nome: PASTA, marca: "OKEY", ano: 2026 } });
  const criada = await gravarFicha(ficha({ materiasPrimas: [{ nome: "Tecido", quantidade: 2, valor: 10 }] }), null, pasta.id);
  if (!criada.ok) falhas.push(`gravarFicha recusou a ficha do portao: ${criada.erros.join("; ")}`);
  else {
    // Quem so tem a Ficha Operacional manda a ficha inteira com o Pre Custo
    // trocado. E exatamente a chamada forjada que esta regra existe para
    // barrar — e a gravacao legitima da aba dela tem de passar na mesma.
    const forjada = ficha({
      materiasPrimas: [{ nome: "Invasor", quantidade: 9, valor: 99 }],
      margemCostura: "1 cm (portao)",
    });
    const r = await gravarFicha(forjada, REF, null, ["operacional"]);
    if (!r.ok) falhas.push(`gravarFicha recusou a gravacao legitima da aba que a pessoa tem: ${r.erros.join("; ")}`);
    const depois = await acharFicha(REF);
    if (depois?.materiasPrimas[0]?.nome !== "Tecido" || depois.materiasPrimas.length !== 1) {
      falhas.push("a chamada forjada reescreveu o Pre Custo no banco");
    }
    if (depois?.margemCostura !== "1 cm (portao)") {
      falhas.push("a aba que a pessoa tem nao foi gravada: a protecao esta apagando trabalho legitimo");
    }

    // A data de liberacao e das duas abas (nasceu na Ficha Tecnica e a
    // Protótipo tambem a edita); as contagens de prova e repilotagem sao so da
    // Protótipo desde 28/12/2026. Campo que a tela oferece e a fusao descarta
    // e trabalho digitado que some sem aviso; o avesso e invasao.
    const LIBERACAO = new Date("2026-09-30T12:00:00Z");
    const antes = await acharFicha(REF);
    const soTecnica = await gravarFicha(
      ficha({ dataLiberacao: LIBERACAO, quantidadeProvas: 7, descricao: "Invasora (portao)" }),
      REF,
      null,
      ["tecnica"],
    );
    if (!soTecnica.ok) falhas.push(`gravarFicha recusou a gravacao da aba Tecnica: ${soTecnica.erros.join("; ")}`);
    const pelaTecnica = await acharFicha(REF);
    if (pelaTecnica?.dataLiberacao?.getTime() !== LIBERACAO.getTime()) {
      falhas.push("quem so tem a Ficha Tecnica nao conseguiu gravar a data de liberacao, que e campo dela");
    }
    if (pelaTecnica?.quantidadeProvas !== antes?.quantidadeProvas) {
      falhas.push("quem so tem a Ficha Tecnica gravou a quantidade de provas, que e da Protótipo");
    }
    if (pelaTecnica?.descricao === "Invasora (portao)") {
      falhas.push("a Ficha Tecnica gravou a descricao, que e da Protótipo: o cabecalho dela so mostra");
    }
    const OUTRA = new Date("2026-10-15T12:00:00Z");
    const soPrototipo = await gravarFicha({ ...pelaTecnica!, dataLiberacao: OUTRA, quantidadeProvas: 7 }, REF, null, ["prototipo"]);
    if (!soPrototipo.ok) falhas.push(`gravarFicha recusou a gravacao da aba Protótipo: ${soPrototipo.erros.join("; ")}`);
    const pelaPrototipo = await acharFicha(REF);
    if (pelaPrototipo?.dataLiberacao?.getTime() !== OUTRA.getTime() || pelaPrototipo?.quantidadeProvas !== 7) {
      falhas.push("quem tem a Protótipo nao conseguiu gravar a liberacao, que e campo dela");
    }

    // O item novo do Pre Custo chega aos Aviamentos mesmo de quem nao alcanca a
    // Ficha Tecnica (29/12/2026), e so ele: o que ja estava la nao muda.
    const comAviamento = await gravarFicha(
      ficha({ aviamentos: [{ ...AVIAMENTO_VAZIO, nome: "Tecido", codigo: "574", quantidade: "1" }] }), REF, null, ["tecnica"],
    );
    if (!comAviamento.ok) falhas.push(`gravarFicha recusou o aviamento: ${comAviamento.erros.join("; ")}`);
    const semCodigo = await acharFicha(REF);
    const custos = [...semCodigo!.materiasPrimas, { nome: "Elastex (portao)", quantidade: 0.3, valor: 1 }];
    await gravarFicha({ ...semCodigo!, materiasPrimas: custos, aviamentos: [] }, REF, null, ["pre-custo"]);
    const atravessou = await acharFicha(REF);
    if (atravessou?.aviamentos.map((a) => `${a.nome}/${a.codigo}/${a.quantidade}`).join() !== "Tecido/574/1,Elastex (portao)//0,3") {
      falhas.push(`o Pre Custo nao levou o item novo aos Aviamentos, ou mexeu no que estava la: ${JSON.stringify(atravessou?.aviamentos)}`);
    }

    // E criar sem a aba 1, que e como a costureira abre a ficha do lote dela:
    // a referencia e a marca vem prontas da pasta, por campos que a tela dela
    // nao desenha. Barrado, isso dava doze erros sobre campos invisiveis.
    const outra = { ...ficha(), referencia: "__portao_aba_b__" };
    const semAba1 = await gravarFicha(outra, null, pasta.id, ["operacional"]);
    if (!semAba1.ok) {
      falhas.push(`quem nao tem a aba 1 nao consegue criar ficha: ${semAba1.erros.join("; ")}`);
    }
  }
  await limpar();

  // 5. A acao passa as abas da sessao. Sem isso o padrao "todas" vale, e a
  // regra inteira fica desligada na unica porta que importa.
  const acao = ler("src/lib/acoes-ficha.ts");
  if (!/gravarFicha\(entrada, referenciaOriginal, pastaId, [^)]*abas/.test(acao)) {
    falhas.push("a Server Action grava sem passar as abas da sessao: a protecao por aba fica desligada");
  }

  // 9. A aba que a pessoa nao tem **aparece**, e nenhum campo dela grava.
  //
  // Decidido em 14/12, no lugar de esconde-la: quem abre a ficha tem de ver a
  // peca inteira, e so nao pode mexer no que nao e seu. A tela nao e a guarda
  // — a guarda e o fundirPorAba la em cima, que roda no servidor. Isto aqui e
  // contra voltar atras na decisao sem ninguem notar.
  const tela = ler("src/components/ficha/ficha-prototipo.tsx");
  // O unico filtro admitido e o do modo leitura (a ficha aberta do quadro, 22/12/2026), que
  // tira o Pre-custo por ser outra porta, e nao por permissao de aba.
  const semModoLeitura = tela.replace('leitura ? ABAS_FICHA.filter((a) => a.id !== "pre-custo")', "");
  if (/ABAS_FICHA\.filter/.test(semModoLeitura)) {
    falhas.push("a tela voltou a sumir com a aba que a pessoa nao tem, em vez de mostra-la bloqueada");
  }
  if (!/<fieldset disabled\b/.test(tela)) {
    falhas.push("a folha da aba que a pessoa nao tem nao esta dentro de <fieldset disabled>: os campos aceitariam digitacao");
  }
  // Todas, e nao quase todas: uma folha esquecida fora do embrulho e uma aba que
  // aceita digitacao sem nada na tela dizendo que aquilo nao vai ser gravado.
  const embrulhadas = (tela.match(/<Bloqueavel bloqueada=\{bloqueada\("/g) ?? []).length;
  if (embrulhadas !== ABAS_FICHA.length) {
    falhas.push(`${embrulhadas} das ${ABAS_FICHA.length} folhas estao dentro do bloqueio da aba`);
  }
  // O croqui e as imagens se marcam clicando no desenho, que nao e campo de
  // formulario: o fieldset nao alcanca isso.
  if (!/pointer-events-none/.test(tela)) {
    falhas.push("a folha bloqueada ainda aceita clique: as marcacoes do croqui nao sao campo, e o fieldset nao as desliga");
  }

  if (falhas.length) {
    console.error(`permissao-aba: ${falhas.length} falha(s)`);
    for (const f of falhas) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(
    `permissao-aba: os ${campos.length} campos da ficha com aba dona, o que vem de aba que a pessoa nao tem e descartado na edicao e passa inteiro na criacao, croqui gravavel pelas duas abas que o oferecem, medidas divididas por campo entre Medidas e Medidas do Molde, e a Server Action passando as abas da sessao — conferido contra o banco.`,
  );
  process.exit(0);
}

main().catch(async (erro) => {
  console.error("permissao-aba: erro inesperado", erro);
  await limpar();
  process.exit(1);
});
