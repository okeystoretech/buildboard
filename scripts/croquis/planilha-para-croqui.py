"""
Tira de cada FICHA TECNICA .xlsx o croqui e a identificacao da peca, para a
carga de teste encher a vitrine com ficha que parece ficha.

    python -I scripts/croquis/planilha-para-croqui.py <pasta com os .xlsx>

Escreve ao lado deste arquivo:

    <referencia>.<ext>   o croqui como esta na planilha, sem reprocessar
    fichas.json          referencia, marca, descricao e colecao de cada uma

A imagem sai crua de proposito: quem converte para webp e corta o lado maximo
e o salvarCroqui() da casa, na hora da carga, pelo mesmo caminho do upload da
tela. Converter aqui seria um segundo pipeline de imagem para manter igual ao
primeiro.

Rodado uma vez, com a saida commitada e conferida a olho. Esta aqui pelo mesmo
motivo que o planilha-para-json.py do catalogo: para a proxima pessoa saber de
onde o dado veio e poder refazer quando as planilhas mudarem.

Stdlib pura (zipfile + ElementTree): .xlsx e um zip de XML, e isto le quatro
arquivos dele. Nao vale uma dependencia.
"""

import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

PLANILHA = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/package/2006/relationships"
REL_DOC = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"

# A aba de onde sai o croqui. O nome vem com numero e espaco sobrando
# ("03 FICHA TECNICA "), entao a comparacao e por conteudo, sem acento.
ABA_DO_CROQUI = "FICHA TECNICA"
ABA_RESERVA = "FICHA DE PROTOTIPO"

# Abaixo disto e o logo da marca, nao croqui. O logo repete em toda aba e
# pesa de 2 a 9 KB; o croqui mais leve destas 33 planilhas tem 49 KB. Cinco
# delas nao tem croqui nenhum na aba Tecnica, so o logo — sem este corte, a
# ficha nasceria com a miniatura do logo e ninguem notaria ate a tela.
MINIMO_CROQUI = 20_000

# Quantas celulas andar a procura do valor de um rotulo. A planilha mescla
# celulas a vontade, e o valor cai alguns passos a direita do rotulo.
PASSOS_A_DIREITA = 14
PASSOS_ABAIXO = 2

MARCAS = {"OKEY": "OKEY", "LOV": "LOV CLUB"}


def sem_acento(texto: str) -> str:
    cru = unicodedata.normalize("NFD", texto)
    return "".join(c for c in cru if unicodedata.category(c) != "Mn").upper().strip()


def arrumar(valor: str | None) -> str | None:
    """
    Tira da digitacao o que viraria dado diferente.

    A planilha mistura o grau (U+00B0) com o ordinal masculino (U+00BA) e as
    vezes come o espaco: "1° Marco", "1º Marco" e "1ºMarco" sao a mesma
    quinzena. Sem isto, uma colecao so aparece como tres na tela, e quem testa
    vai atras de um defeito que esta na planilha, nao no sistema.
    """
    if valor is None:
        return None
    texto = valor.replace("\u00b0", "\u00ba")
    texto = re.sub(r"(\d\u00ba)(?=\S)", r"\1 ", texto)
    texto = re.sub(r"\s+", " ", texto).strip()
    return texto or None


def coluna_para_numero(letras: str) -> int:
    n = 0
    for c in letras:
        n = n * 26 + (ord(c) - 64)
    return n


def partir_referencia(celula: str) -> tuple[str, int]:
    """"B7" -> ("B", 7). A celula sempre vem como letras mais digitos."""
    m = re.match(r"([A-Z]+)(\d+)", celula)
    if m is None:
        return ("", 0)
    return (m.group(1), int(m.group(2)))


def textos_compartilhados(z: zipfile.ZipFile) -> list[str]:
    """
    O xlsx guarda todo texto repetido num pool e a celula so aponta o indice.
    Um item pode vir partido em varios <t> quando tem formatacao no meio, e ai
    o texto da celula e a juncao de todos eles.
    """
    if "xl/sharedStrings.xml" not in z.namelist():
        return []
    raiz = ET.fromstring(z.read("xl/sharedStrings.xml"))
    return ["".join(t.text or "" for t in si.iter(f"{{{PLANILHA}}}t")) for si in raiz]


def relacoes(z: zipfile.ZipFile, arquivo: str) -> dict[str, str]:
    """Id -> alvo, do .rels de um arquivo. Alvo relativo a pasta dele."""
    pasta = "/".join(arquivo.split("/")[:-1])
    caminho = f"{pasta}/_rels/{arquivo.split('/')[-1]}.rels"
    if caminho not in z.namelist():
        return {}
    raiz = ET.fromstring(z.read(caminho))
    saida = {}
    for r in raiz.findall(f"{{{REL}}}Relationship"):
        alvo = r.get("Target", "")
        # "../media/image4.png" a partir de xl/drawings/ e xl/media/image4.png.
        partes = [p for p in f"{pasta}/{alvo}".split("/") if p != "."]
        resolvido: list[str] = []
        for p in partes:
            if p == ".." and resolvido:
                resolvido.pop()
            elif p != "..":
                resolvido.append(p)
        saida[r.get("Id", "")] = "/".join(resolvido)
    return saida


def abas(z: zipfile.ZipFile) -> dict[str, str]:
    """Nome da aba (sem acento) -> caminho do sheet.xml."""
    raiz = ET.fromstring(z.read("xl/workbook.xml"))
    rels = relacoes(z, "xl/workbook.xml")
    saida = {}
    for s in raiz.iter(f"{{{PLANILHA}}}sheet"):
        rid = s.get(f"{{{REL_DOC}}}id", "")
        if rid in rels:
            saida[sem_acento(s.get("name", ""))] = rels[rid]
    return saida


def celulas(z: zipfile.ZipFile, aba: str, pool: list[str]) -> dict[str, str]:
    """Celula -> texto, so das que tem texto."""
    raiz = ET.fromstring(z.read(aba))
    saida = {}
    for c in raiz.iter(f"{{{PLANILHA}}}c"):
        ref = c.get("r", "")
        tipo = c.get("t", "")
        if tipo == "s":
            v = c.find(f"{{{PLANILHA}}}v")
            i = int(v.text) if v is not None and v.text else -1
            texto = pool[i] if 0 <= i < len(pool) else ""
        elif tipo == "inlineStr":
            texto = "".join(t.text or "" for t in c.iter(f"{{{PLANILHA}}}t"))
        else:
            v = c.find(f"{{{PLANILHA}}}v")
            texto = (v.text or "") if v is not None else ""
        if texto.strip():
            saida[ref] = texto.strip()
    return saida


def valor_do_rotulo(celulas_da_aba: dict[str, str], rotulo: str) -> str | None:
    """
    O que esta escrito ao lado de um rotulo como "DESCRICAO:".

    Procura na mesma celula primeiro (acontece de vir "DESCRICAO: Vestido"),
    depois a direita na mesma linha, depois logo abaixo. Para no primeiro
    texto que nao seja outro rotulo — rotulo termina em ":" nesta planilha.
    """
    alvo = sem_acento(rotulo).rstrip(":")
    for ref, texto in celulas_da_aba.items():
        limpo = sem_acento(texto)
        if not limpo.startswith(alvo):
            continue

        resto = texto.split(":", 1)[1].strip() if ":" in texto else ""
        if resto:
            return resto

        letras, linha = partir_referencia(ref)
        if not letras:
            continue
        coluna = coluna_para_numero(letras)

        vizinhas = [
            (c, l)
            for c in range(coluna + 1, coluna + 1 + PASSOS_A_DIREITA)
            for l in [linha]
        ] + [(coluna, linha + d) for d in range(1, PASSOS_ABAIXO + 1)]

        for c, l in vizinhas:
            nome = ""
            n = c
            while n > 0:
                n, r = divmod(n - 1, 26)
                nome = chr(65 + r) + nome
            valor = celulas_da_aba.get(f"{nome}{l}", "").strip()
            if valor and not valor.rstrip().endswith(":"):
                return valor
    return None


def maior(z: zipfile.ZipFile, imagens: list[str]) -> tuple[str, bytes] | None:
    """A mais pesada das candidatas, ja descartado o que e logo."""
    vale = [a for a in imagens if z.getinfo(a).file_size >= MINIMO_CROQUI]
    if not vale:
        return None
    escolhida = max(vale, key=lambda a: z.getinfo(a).file_size)
    return (Path(escolhida).suffix.lower(), z.read(escolhida))


def croqui_da_aba(z: zipfile.ZipFile, aba: str) -> tuple[str, bytes] | None:
    """
    A maior imagem desenhada sobre a aba.

    Maior e nao primeira porque a aba tambem carrega o logo da marca, e a
    ordem dentro do drawing nao diz qual e qual. O croqui e, com folga, a
    imagem pesada da folha.
    """
    raiz = ET.fromstring(z.read(aba))
    d = raiz.find(f"{{{PLANILHA}}}drawing")
    if d is None:
        return None
    rid = d.get(f"{{{REL_DOC}}}id", "")
    desenho = relacoes(z, aba).get(rid)
    if desenho is None:
        return None

    return maior(
        z,
        [
            alvo
            for alvo in relacoes(z, desenho).values()
            if alvo.lower().endswith((".png", ".jpg", ".jpeg"))
        ],
    )


def ler(arquivo: Path) -> dict | None:
    nome = sem_acento(arquivo.stem)

    m = re.match(r"(\d{7})", arquivo.stem)
    if m is None:
        print(f"  ! {arquivo.name}: nome nao comeca com referencia de 7 digitos")
        return None
    referencia = m.group(1)

    marca = next((v for k, v in MARCAS.items() if k in nome), None)
    if marca is None:
        print(f"  ! {arquivo.name}: nao achei OKEY nem LOV no nome")
        return None

    with zipfile.ZipFile(arquivo) as z:
        todas = abas(z)
        pool = textos_compartilhados(z)

        aba = next((v for k, v in todas.items() if ABA_DO_CROQUI in k), None)
        reserva = next((v for k, v in todas.items() if ABA_RESERVA in k), None)
        if aba is None:
            print(f"  ! {arquivo.name}: sem aba {ABA_DO_CROQUI}")
            return None

        # Tecnica primeiro, Prototipo depois, e por ultimo a mais pesada do
        # arquivo inteiro. A ordem importa: a Tecnica e onde o croqui anotado
        # mora, e a varredura geral pode cair numa foto de acabamento.
        origem = "tecnica"
        imagem = croqui_da_aba(z, aba)
        if imagem is None and reserva is not None:
            origem = "prototipo"
            imagem = croqui_da_aba(z, reserva)
        if imagem is None:
            origem = "varredura"
            imagem = maior(
                z,
                [
                    n
                    for n in z.namelist()
                    if n.startswith("xl/media/")
                    and n.lower().endswith((".png", ".jpg", ".jpeg"))
                ],
            )
        if imagem is None:
            print(f"  ! {arquivo.name}: nenhuma imagem acima de {MINIMO_CROQUI // 1000} KB")
            return None

        # A identificacao e preenchida na Prototipo e so repetida na Tecnica;
        # ler as duas cobre a planilha que deixou uma delas em branco.
        campos = celulas(z, aba, pool)
        if reserva is not None:
            campos = {**celulas(z, reserva, pool), **campos}

        descricao = arrumar(valor_do_rotulo(campos, "DESCRICAO"))
        colecao = arrumar(valor_do_rotulo(campos, "COLECAO"))

    extensao, bytes_ = imagem
    destino = Path(__file__).parent / f"{referencia}{extensao}"
    destino.write_bytes(bytes_)

    print(
        f"  {referencia}  {marca:9s} {(descricao or '?'):32s} "
        f"{(colecao or '?'):14s} {len(bytes_) // 1024:4d} KB  {origem}"
    )
    return {
        "referencia": referencia,
        "marca": marca,
        "descricao": descricao,
        "colecao": colecao,
        "arquivo": destino.name,
    }


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2

    pasta = Path(sys.argv[1])
    planilhas = sorted(p for p in pasta.glob("*.xlsx") if not p.name.startswith("~$"))
    if not planilhas:
        print(f"nenhum .xlsx em {pasta}")
        return 1

    print(f"{len(planilhas)} planilhas em {pasta}\n")
    fichas = [f for p in planilhas if (f := ler(p)) is not None]

    saida = Path(__file__).parent / "fichas.json"
    saida.write_text(
        json.dumps(fichas, ensure_ascii=False, indent=2) + "\n", encoding="utf8"
    )

    sem_descricao = [f["referencia"] for f in fichas if not f["descricao"]]
    sem_colecao = [f["referencia"] for f in fichas if not f["colecao"]]
    print(f"\n{len(fichas)}/{len(planilhas)} fichas em {saida.name}")
    if sem_descricao:
        print(f"sem descricao: {', '.join(sem_descricao)}")
    if sem_colecao:
        print(f"sem colecao: {', '.join(sem_colecao)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
