// Todo portao que le arquivo do projeto tem regex com \n literal e ancora $.
// core.autocrlf=true escreve o working tree em CRLF no primeiro checkout de um
// clone (o .gitattributes so vale a partir do checkout seguinte), e qualquer
// editor ou script pode fazer o mesmo depois. Normalizar na leitura fecha a
// classe inteira num lugar, em vez de espalhar \r? por 10 expressoes.
import { readFileSync } from "node:fs";

export function ler(caminho: string): string {
  return readFileSync(caminho, "utf8").replace(/\r\n/g, "\n");
}
