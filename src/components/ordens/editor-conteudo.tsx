"use client";

import { useEffect, useRef, useState, type SelectHTMLAttributes } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  ImagePlus,
  Italic,
  Link2,
  Link2Off,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { CORES_REALCE, CORES_TEXTO, type Conteudo } from "@/lib/conteudo";
import { cn } from "@/lib/utils";

// O desenho do conteudo dentro do editor. Em variante de classe e nao em CSS
// global: o reset do Tailwind tira a aparencia de h1, ul e blockquote, e
// devolve-la aqui mantem a regra ao lado de quem a usa, na escala de fonte da
// casa.
// A altura mora no proprio editor, e nao num involucro esticado: o dialogo do
// lote ocupa quase a tela, e quem cresce tem de ser a area clicavel. Involucro
// alto com editor baixo deixaria uma faixa que parece campo e nao recebe foco.
// Qual altura, quem diz e quem usa: o dialogo do lote tem a tela toda, a
// Combinacao da ficha tem meia linha de um grid que precisa caber numa folha.
const CORPO = [
  "w-full rounded-sm border border-outline-variant bg-surface-container-lowest px-3 py-2",
  // No papel o campo e a secao: borda e cantos dentro de uma secao que ja tem
  // os seus desenham uma caixa dentro da outra, e a altura minima da tela
  // viraria espaco em branco roubado do croqui ao lado.
  "print:rounded-none print:border-0 print:p-0 print:min-h-0 [&_.ProseMirror]:print:min-h-0",
  "font-body text-body-md text-on-surface focus-visible:border-primary",
  "[&_.ProseMirror]:outline-none",
  "[&_h1]:font-headline [&_h1]:text-headline-md [&_h2]:font-headline [&_h2]:text-title-md [&_h3]:font-headline [&_h3]:text-label-lg",
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5",
  "[&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pl-0",
  "[&_li[data-checked]]:flex [&_li[data-checked]]:items-start [&_li[data-checked]]:gap-gutter-xs",
  "[&_li[data-checked]>label]:shrink-0 [&_li[data-checked]>div]:min-w-0 [&_li[data-checked]>div]:flex-1",
  "[&_blockquote]:border-l-2 [&_blockquote]:border-outline-variant [&_blockquote]:pl-gutter-sm [&_blockquote]:text-on-surface-variant",
  "[&_pre]:bg-surface-container [&_pre]:rounded-sm [&_pre]:p-gutter-sm [&_pre]:font-mono [&_pre]:text-mono-sm",
  "[&_code]:font-mono [&_code]:text-mono-sm",
  "[&_a]:text-primary [&_a]:underline",
  // Teto de altura junto com o de largura: sem ele uma foto em pe — e croqui
  // de ficha agora entra aqui sozinho — enche o painel inteiro e empurra o
  // resto da descricao para fora da vista de quem abre o card. w-auto para a
  // proporcao acompanhar o corte da altura.
  "[&_img]:max-w-full [&_img]:max-h-[18rem] [&_img]:w-auto [&_img]:rounded-sm",
  // A dica cinza do paragrafo vazio, no padrao "Ex.:" da casa.
  "[&_p.is-editor-empty:first-child::before]:text-on-surface-variant/70 [&_p.is-editor-empty:first-child::before]:float-left",
  "[&_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_p.is-editor-empty:first-child::before]:pointer-events-none",
  "[&_p.is-editor-empty:first-child::before]:h-0",
].join(" ");

export function EditorConteudo({
  inicial,
  aoMudar,
  dica,
  altura = "min-h-[24rem] [&_.ProseMirror]:min-h-[22rem]",
  limite,
  enviarImagem,
  enxuto = false,
}: {
  inicial: Conteudo;
  aoMudar: (c: Conteudo) => void;
  // A dica cinza do campo vazio. Sem valor padrao de proposito: a do lote fala
  // de remessa, e a mesma frase na Combinacao da ficha seria dado errado.
  dica: string;
  altura?: string;
  // Teto de caracteres, para o texto caber na caixa de quem tem caixa de
  // tamanho fixo. Sem valor, o editor nao tem teto — e o caso do lote, cuja
  // descricao rola na tela e nao sai no papel.
  limite?: number;
  // Quem guarda a imagem colada. Nao e detalhe de estilo: a acao do lote exige
  // permissao de edicao em /ordens, e quem so tem a ficha nao conseguiria
  // colar imagem na Combinacao — o editor e o mesmo, a porta nao.
  // Sem ele o editor nao recebe imagem (nem botao, nem colar, nem arrastar).
  enviarImagem?: (f: File) => Promise<{ ok: true; url: string } | { ok: false; erro: string }>;
  // So negrito, cor e realce: a Combinacao da ficha (24/12/2026), uma caixa
  // pequena de tamanho fixo onde titulo, lista e alinhamento nao cabem.
  enxuto?: boolean;
}) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const editor = useEditor({
    // Sem isto o editor desenha no servidor e o React reclama de hidratacao:
    // o conteudo do ProseMirror so existe depois que o navegador o monta.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        // O link abre em aba nova e sem passar forca para o site de destino.
        // openOnClick desligado: dentro do editor, clicar no link e para
        // edita-lo, nao para sair da pagina.
        link: {
          openOnClick: false,
          autolink: false,
          HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: dica }),
      // O teto e do editor, que simplesmente para de aceitar tecla. Quem
      // valida de verdade e o schema no servidor: Server Action e porta
      // publica, e o documento pode chegar sem passar por aqui.
      ...(limite === undefined ? [] : [CharacterCount.configure({ limit: limite })]),
    ],
    // Documento vazio e `content: []`, e o ProseMirror aceita isso ao pe da
    // letra: a area fica sem paragrafo nenhum, sem lugar para o cursor. A
    // caixa nao recebia texto nenhum e a dica cinza, que mora no primeiro
    // paragrafo, nao aparecia — valia para toda Combinacao e para todo lote
    // recem-criado, que nascem com CONTEUDO_VAZIO.
    content: inicial.content.length === 0 ? { type: "doc", content: [{ type: "paragraph" }] } : inicial,
    editorProps: {
      attributes: { class: "focus:outline-none" },
      // Colar e arrastar imagem sao os gestos naturais de quem monta uma
      // observacao de lote. Cada arquivo sobe para o mesmo cofre do croqui —
      // o editor nunca guarda a imagem dentro do documento.
      handlePaste: (_vista, evento) => enviarDoEvento(evento.clipboardData),
      handleDrop: (_vista, evento) => enviarDoEvento((evento as DragEvent).dataTransfer),
    },
    // A copia nao e zelo: `getJSON()` devolve os `attrs` vivos do editor, e a
    // Server Action os perde no caminho — o link, a cor e o alinhamento
    // chegavam ao servidor sem atributo nenhum e morriam na limpeza. Cortar o
    // laco aqui entrega um objeto chao, que atravessa inteiro.
    onUpdate: ({ editor: e }) => aoMudar(JSON.parse(JSON.stringify(e.getJSON())) as Conteudo),
  });

  // O conteudo chega de fora tambem depois de montado: a Ficha Tecnica tem um
  // editor na tela e outro na folha impressa, e o da folha so lia `inicial` ao
  // nascer — o que se escrevia na tela nao saia no papel ate recarregar. O
  // editor onde se digita ja tem esse conteudo, e a comparacao o deixa quieto.
  useEffect(() => {
    if (editor === null) return;
    const doc = inicial.content.length === 0 ? { type: "doc", content: [{ type: "paragraph" }] } : inicial;
    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(doc)) editor.commands.setContent(doc, { emitUpdate: false });
  }, [editor, inicial]);

  function enviarDoEvento(dados: DataTransfer | null): boolean {
    if (enviarImagem === undefined) return false;
    const imagens = Array.from(dados?.files ?? []).filter((f) => f.type.startsWith("image/"));
    if (imagens.length === 0) return false;
    void subir(imagens[0]);
    // true: o editor para de tratar o evento, senao ele colaria tambem o
    // caminho do arquivo como texto ao lado da imagem.
    return true;
  }

  async function subir(f: File) {
    if (enviarImagem === undefined) return;
    setEnviando(true);
    setErro(null);
    const r = await enviarImagem(f);
    setEnviando(false);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    editor?.chain().focus().setImage({ src: r.url, alt: f.name.replace(/\.[^.]+$/, "") }).run();
  }

  if (editor === null) return <div className={cn(CORPO, altura)} aria-busy />;

  return (
    <div className="flex flex-col gap-gutter-sm">
      <Barra
        enxuto={enxuto}
        comImagem={enviarImagem !== undefined}
        editor={editor}
        enviando={enviando}
        aoPedirImagem={() => arquivo.current?.click()}
        link={link}
        aoLink={setLink}
      />

      <input
        ref={arquivo}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          // Limpa o campo: escolher a mesma imagem duas vezes seguidas nao
          // dispara change nenhum se o valor continuar la.
          e.target.value = "";
          if (f) void subir(f);
        }}
      />

      {erro === null ? null : (
        <p role="alert" className="font-body text-body-sm text-error">
          {erro}
        </p>
      )}

      <EditorContent editor={editor} className={cn(CORPO, altura)} />

      {limite === undefined ? null : (
        // nao-imprime: contador e ajuda de quem escreve, nao dado da ficha.
        <p className="nao-imprime self-end font-body text-label-sm text-on-surface-variant">
          {editor.storage.characterCount.characters()} de {limite} caracteres
        </p>
      )}
    </div>
  );
}

const BOTAO = "size-8 rounded-sm";

// Os seletores da barra na altura dos botoes dela (32px). !min-h-0 porque o
// min-h-touch do campo nao se funde com min-h-0 no cn e passava por cima: o
// seletor saia com 44px ao lado do negrito de 32. A seta e a do proprio
// componente, afastada da borda, e nao a do navegador, que encosta nela.
function SelectDaBarra({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative inline-flex">
      <Select {...props} className={cn("h-8 !min-h-0 appearance-none py-0 pl-2.5 pr-8 text-label-sm", className)} />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-on-surface-variant"
      />
    </span>
  );
}

function Ferramenta({
  rotulo,
  icone: Icone,
  ativo,
  aoClicar,
  desabilitado,
}: {
  rotulo: string;
  icone: typeof Bold;
  ativo?: boolean;
  aoClicar: () => void;
  desabilitado?: boolean;
}) {
  return (
    <Button
      variant={ativo ? "primary" : "icon"}
      size="icon"
      className={BOTAO}
      // aria-pressed e o que diz a um leitor de tela que o negrito esta
      // ligado: a cor do botao sozinha nao conta isso a ninguem.
      aria-pressed={ativo}
      aria-label={rotulo}
      title={rotulo}
      disabled={desabilitado}
      onClick={aoClicar}
    >
      <Icone className="size-[16px]" aria-hidden />
    </Button>
  );
}

function Barra({
  enxuto,
  comImagem,
  editor,
  enviando,
  aoPedirImagem,
  link,
  aoLink,
}: {
  enxuto: boolean;
  comImagem: boolean;
  editor: Editor;
  enviando: boolean;
  aoPedirImagem: () => void;
  link: string | null;
  aoLink: (v: string | null) => void;
}) {
  const nivel = editor.isActive("heading", { level: 1 })
    ? "1"
    : editor.isActive("heading", { level: 2 })
      ? "2"
      : editor.isActive("heading", { level: 3 })
        ? "3"
        : "0";

  return (
    // Grudada no topo: a descricao longa rola, e uma barra que sobe junto com
    // o texto deixa quem escreve sem negrito na metade de baixo. O fundo e o
    // da folha porque sem ele o texto passaria por tras dos botoes.
    // nao-imprime: a Combinacao da ficha sai no papel, e vinte botoes de
    // formatacao impressos no meio da folha nao sao dado nenhum.
    <div
      data-enxuto={enxuto || undefined}
      className="nao-imprime sticky top-0 z-10 flex flex-col gap-gutter-xs bg-surface-container-lowest pt-gutter-md data-[enxuto]:static data-[enxuto]:pt-0"
    >
      {/* role=toolbar junta os botoes num grupo so para quem navega por
          teclado, em vez de vinte paradas de Tab antes do texto. */}
      <div role="toolbar" aria-label="Ferramentas de texto" className="flex flex-wrap items-center gap-gutter-xs">
        {enxuto ? null : (
          <>
        <Ferramenta rotulo="Desfazer" icone={Undo2} aoClicar={() => editor.chain().focus().undo().run()} desabilitado={!editor.can().undo()} />
        <Ferramenta rotulo="Refazer" icone={Redo2} aoClicar={() => editor.chain().focus().redo().run()} desabilitado={!editor.can().redo()} />

        <SelectDaBarra
          aria-label="Nível do título"
          value={nivel}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "0") editor.chain().focus().setParagraph().run();
            else editor.chain().focus().toggleHeading({ level: Number(v) as 1 | 2 | 3 }).run();
          }}
        >
          <option value="0">Parágrafo</option>
          <option value="1">Título 1</option>
          <option value="2">Título 2</option>
          <option value="3">Título 3</option>
        </SelectDaBarra>
          </>
        )}

        <Ferramenta rotulo="Negrito" icone={Bold} ativo={editor.isActive("bold")} aoClicar={() => editor.chain().focus().toggleBold().run()} />
        {enxuto ? null : (
          <>
        <Ferramenta rotulo="Itálico" icone={Italic} ativo={editor.isActive("italic")} aoClicar={() => editor.chain().focus().toggleItalic().run()} />
        <Ferramenta rotulo="Sublinhado" icone={UnderlineIcon} ativo={editor.isActive("underline")} aoClicar={() => editor.chain().focus().toggleUnderline().run()} />
        <Ferramenta rotulo="Tachado" icone={Strikethrough} ativo={editor.isActive("strike")} aoClicar={() => editor.chain().focus().toggleStrike().run()} />
          </>
        )}

        {/* Paleta fechada nas duas: a cor vai para um style inline, e valor
            livre ali e CSS de terceiro dentro da pagina. O servidor recusa o
            que nao estiver nesta lista. */}
        <SelectDaBarra
          aria-label="Cor do texto"
          value={CORES_TEXTO.find((c) => editor.isActive("textStyle", { color: c.id }))?.id ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "") editor.chain().focus().unsetColor().run();
            else editor.chain().focus().setColor(v).run();
          }}
        >
          <option value="">Cor</option>
          {CORES_TEXTO.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </SelectDaBarra>

        <SelectDaBarra
          aria-label="Realce"
          value={CORES_REALCE.find((c) => editor.isActive("highlight", { color: c.id }))?.id ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "") editor.chain().focus().unsetHighlight().run();
            else editor.chain().focus().toggleHighlight({ color: v }).run();
          }}
        >
          <option value="">Realce</option>
          {CORES_REALCE.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </SelectDaBarra>

        {enxuto ? null : (
          <>
        <Ferramenta
          rotulo="Link"
          icone={Link2}
          ativo={editor.isActive("link")}
          aoClicar={() => aoLink(link === null ? (editor.getAttributes("link").href ?? "") : null)}
        />
        {editor.isActive("link") ? (
          <Ferramenta rotulo="Tirar o link" icone={Link2Off} aoClicar={() => editor.chain().focus().unsetLink().run()} />
        ) : null}

        <Ferramenta rotulo="Lista com marcadores" icone={List} ativo={editor.isActive("bulletList")} aoClicar={() => editor.chain().focus().toggleBulletList().run()} />
        <Ferramenta rotulo="Lista numerada" icone={ListOrdered} ativo={editor.isActive("orderedList")} aoClicar={() => editor.chain().focus().toggleOrderedList().run()} />
        <Ferramenta rotulo="Lista de tarefas" icone={ListChecks} ativo={editor.isActive("taskList")} aoClicar={() => editor.chain().focus().toggleTaskList().run()} />

        <Ferramenta rotulo="Alinhar à esquerda" icone={AlignLeft} ativo={editor.isActive({ textAlign: "left" })} aoClicar={() => editor.chain().focus().setTextAlign("left").run()} />
        <Ferramenta rotulo="Centralizar" icone={AlignCenter} ativo={editor.isActive({ textAlign: "center" })} aoClicar={() => editor.chain().focus().setTextAlign("center").run()} />
        <Ferramenta rotulo="Alinhar à direita" icone={AlignRight} ativo={editor.isActive({ textAlign: "right" })} aoClicar={() => editor.chain().focus().setTextAlign("right").run()} />

        <Ferramenta rotulo="Citação" icone={Quote} ativo={editor.isActive("blockquote")} aoClicar={() => editor.chain().focus().toggleBlockquote().run()} />
        <Ferramenta rotulo="Código" icone={Code} ativo={editor.isActive("codeBlock")} aoClicar={() => editor.chain().focus().toggleCodeBlock().run()} />
          </>
        )}
        {enxuto || !comImagem ? null : (
          <Ferramenta rotulo="Imagem" icone={ImagePlus} aoClicar={aoPedirImagem} desabilitado={enviando} />
        )}
      </div>

      {link === null ? null : (
        <div className="flex items-center gap-gutter-xs">
          <Input
            autoFocus
            value={link}
            placeholder="Ex.: https://..."
            aria-label="Endereço do link"
            className="h-9 min-h-0 flex-1 py-1 text-body-sm"
            onChange={(e) => aoLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") aoLink(null);
              if (e.key !== "Enter") return;
              e.preventDefault();
              aplicarLink(editor, link);
              aoLink(null);
            }}
          />
          <Button
            size="sm"
            onClick={() => {
              aplicarLink(editor, link);
              aoLink(null);
            }}
          >
            Aplicar
          </Button>
        </div>
      )}
    </div>
  );
}

/** So http e https: `javascript:` num href e codigo rodando a um clique. */
function aplicarLink(editor: Editor, href: string) {
  const limpo = href.trim();
  if (limpo === "") {
    editor.chain().focus().unsetLink().run();
    return;
  }
  // Quem digita "exemplo.com" quer um link, e nao o botao que nao faz nada.
  // So o endereco sem esquema nenhum ganha o https; `javascript:` ja trouxe o
  // seu, e continua sendo recusado.
  const endereco = /^[a-z][a-z0-9+.-]*:/i.test(limpo) ? limpo : `https://${limpo}`;
  if (!/^https?:\/\//i.test(endereco)) return;
  editor.chain().focus().extendMarkRange("link").setLink({ href: endereco }).run();
}
