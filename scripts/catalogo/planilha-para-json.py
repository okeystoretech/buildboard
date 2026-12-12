# -*- coding: utf-8 -*-
"""Converte "BANCO DE DADOS - CRIACAO.xlsx" em prisma/catalogo.json.

Roda a mao, so quando a planilha muda: `python scripts/catalogo/planilha-para-json.py <caminho.xlsx>`
(precisa de python com openpyxl). O que vale no dia a dia e o JSON gerado, que
o seed carrega uma vez; dai em diante o catalogo e editado pela tela e esta
planilha deixa de ser a fonte.

As abas tem blocos lado a lado, titulo de grupo na mesma coluna dos itens e
celulas mescladas por nivel. Cada aba ganha a sua leitura aqui em vez de uma
funcao generica: sao sete formatos diferentes, e uma funcao que tentasse
servir aos sete seria mais dificil de conferir do que as sete.
"""
import json
import re
import sys
from pathlib import Path

import openpyxl


def celulas(ws):
    """Linhas da aba como listas de texto, ja aparadas."""
    fora = []
    for linha in ws.iter_rows(values_only=True):
        fora.append(["" if c is None else str(c).strip() for c in linha])
    return fora


def em(linha, i):
    return linha[i] if i < len(linha) else ""


def vazio(linha, indices):
    return all(em(linha, i) == "" for i in indices)


def operacional(ws):
    # Coluna 0 e o nome da sequencia e vale ate aparecer outro: na planilha ela
    # fica em branco nas operacoes seguintes do mesmo grupo.
    saida, grupo = [], ""
    for linha in celulas(ws)[1:]:
        if not any(linha):
            continue
        if em(linha, 0):
            grupo = em(linha, 0)
        if not em(linha, 1):
            # Linha so com o titulo: observacao solta no fim da planilha.
            if em(linha, 4):
                saida.append({"grupo": grupo, "operacao": "", "maquina": "", "informacao": "", "observacao": em(linha, 4)})
            continue
        saida.append({
            "grupo": grupo,
            "operacao": em(linha, 1),
            "maquina": em(linha, 2),
            "informacao": em(linha, 3),
            "observacao": em(linha, 4),
        })
    return saida


def codigos(ws):
    # O cabecalho e descartado pelo conteudo e nao pela posicao: a planilha ja
    # veio com uma linha em branco antes dele, e cortar "a primeira linha" a
    # cego deixaria COD./MEDIDAS/MIX entrar como se fosse uma medida.
    saida = []
    for linha in celulas(ws):
        codigo, nome = em(linha, 0), em(linha, 1)
        if (codigo == "" and nome == "") or codigo.upper() == "COD.":
            continue
        saida.append({"codigo": codigo, "nome": nome, "mix": em(linha, 2)})
    return saida


def aviamentos(ws):
    # Dois blocos lado a lado: colunas 0-6 e 8-14. Em cada um, linha com nome e
    # o resto vazio e titulo de grupo (BOTOES, ZIPERES, ...).
    saida = []
    for base in (0, 8):
        campos = list(range(base + 1, base + 7))
        grupo = ""
        for linha in celulas(ws)[1:]:
            nome = em(linha, base)
            if nome == "" and vazio(linha, campos):
                continue
            if nome.upper() in ("AVIAMENTOS", "FORNECEDOR"):
                continue  # cabecalho do bloco da direita
            if nome and vazio(linha, campos):
                grupo = nome
                continue
            if nome == "":
                continue
            saida.append({
                "grupo": grupo,
                "nome": nome,
                "fornecedor": em(linha, base + 1),
                "codigo": em(linha, base + 2),
                "unidade": em(linha, base + 3),
                "precoUnitario": em(linha, base + 4),
                "imposto": em(linha, base + 5),
                "custo": em(linha, base + 6),
            })
    return saida


def tecidos(ws):
    saida = []
    for linha in celulas(ws):
        nome = em(linha, 1)
        if nome in ("", "TECIDOS", "PRODUTO"):
            continue
        saida.append({"nome": nome, "valor": em(linha, 2), "composicao": em(linha, 3)})
    return saida


def costura(ws):
    # Duas tabelas na mesma aba. Em Lov Club cada nivel e uma coluna; em Okey
    # cada nivel ocupa duas (celula mesclada no cabecalho), e as duas sao
    # guardadas: 12 e 14 sao os dois precos daquele nivel, nao um so.
    linhas = celulas(ws)
    saida = []
    blocos = [
        ("Lov Club", 4, 17, {"N1": (3, None), "N2": (5, None), "N3": (7, None)}),
        ("Okey", 22, 41, {"N1": (3, 4), "N2": (6, 7), "N3": (9, 10), "N4": (12, 13), "N5": (15, 16)}),
    ]
    for marca, ini, fim, niveis in blocos:
        for linha in linhas[ini:fim]:
            peca = em(linha, 1)
            if peca == "":
                continue
            observacao = next((c for c in linha[17:] if c), "")
            for nivel, (a, b) in niveis.items():
                valor = em(linha, a)
                ate = em(linha, b) if b is not None else ""
                if valor == "" and ate == "":
                    continue
                saida.append({
                    "marca": marca, "peca": peca, "nivel": nivel,
                    "valor": valor, "valorAte": ate, "observacao": observacao,
                })
    return saida


def preco_venda(ws, marca, blocos, colunas):
    # Categoria vem mesclada na vertical: vale ate aparecer outra.
    saida = []
    for base in blocos:
        categoria = ""
        for linha in celulas(ws)[3:]:
            if em(linha, base):
                categoria = em(linha, base)
            porte = em(linha, base + 1)
            # So P1..P5 e linha de preco. Embaixo da tabela a planilha tem um
            # bloco de multiplicadores (Okey atacado 3,3 / varejo 7,2) que cai
            # nestas mesmas colunas e nao e preco de peca nenhuma.
            if not re.fullmatch(r"P\s*\d+", porte, re.IGNORECASE):
                continue
            if categoria == "":
                continue
            valores = {nome: em(linha, base + desloc) for nome, desloc in colunas.items()}
            if not any(valores.values()):
                continue
            saida.append({"marca": marca, "categoria": categoria, "porte": porte, **valores})
    return saida


def medidas_base(ws):
    # Blocos de tres linhas: o tamanho, os rotulos e os valores.
    linhas = celulas(ws)
    saida = []
    for i, linha in enumerate(linhas):
        rotulos = [em(linha, c) for c in (2, 3, 4)]
        if rotulos != ["BUSTO", "CINTURA", "QUADRIL"]:
            continue
        tamanho = next((c for c in linhas[i - 1] if c), "")
        valores = linhas[i + 1] if i + 1 < len(linhas) else []
        saida.append({
            "tamanho": tamanho,
            "busto": em(valores, 2),
            "cintura": em(valores, 3),
            "quadril": em(valores, 4),
        })
    return saida


def main(caminho):
    wb = openpyxl.load_workbook(caminho, data_only=True)
    cheias = {
        "operacional": operacional(wb["OPERACIONAL"]),
        "codigosMedida": codigos(wb["CÓDIGOS DE MEDIDAS"]),
        "aviamentos": aviamentos(wb["AVIAMENTOS"]),
        "tecidos": tecidos(wb["PREÇO TECIDOS"]),
        "costura": costura(wb["COSTURA"]),
        "precoVenda": (
            preco_venda(wb["NOVO PREÇO OKEY"], "Okey", (0, 8),
                        {"maximo": 2, "atacado": 3, "varejo": 4, "especialAtacado": 5, "especialVarejo": 6})
            + preco_venda(wb["NOVO PREÇO LOV"], "Lov Club", (0,),
                          {"maximo": 2, "atacado": 3, "varejo": 4, "especialAtacado": 99, "especialVarejo": 99})
        ),
        "medidasBase": medidas_base(wb["TABELA DE MEDIDAS"]),
    }
    destino = Path(__file__).resolve().parents[2] / "prisma" / "catalogo.json"
    destino.write_text(json.dumps(cheias, ensure_ascii=False, indent=1), encoding="utf-8")
    for nome, linhas in cheias.items():
        print(f"{nome}: {len(linhas)} linhas")
    print(f"-> {destino}")


if __name__ == "__main__":
    main(sys.argv[1])
