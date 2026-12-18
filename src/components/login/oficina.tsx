/**
 * O desenho da porta: uma ficha tecnica aberta, duas cartelas e a linha de
 * costura passando por baixo. Nao e ilustracao de banco de imagem — e o que
 * a casa faz, desenhado com a mesma regua do resto (fio de 1,2 a 1,8, canto
 * de 3, tracejado onde a medida ainda nao esta fechada).
 *
 * Todas as cores saem dos tokens, nenhuma fixa: no noturno o papel escurece e
 * o fio clareia junto, sem segunda versao do arquivo. Por isso `hsl(var())` e
 * nao hex — um `#FAF7F2` aqui dentro acenderia uma folha branca no escuro.
 *
 * aria-hidden porque nao carrega informacao: quem usa leitor de tela recebe a
 * mesma coisa pela frase ao lado, e um desenho descrito peca a peca so
 * atrasaria quem quer entrar.
 */
export function Oficina() {
  const papel = "hsl(var(--surface-container-low))";
  const tinta = "hsl(var(--on-surface))";
  const risco = "hsl(var(--on-surface-variant))";
  const fio = "hsl(var(--outline-variant))";
  const ferrugem = "hsl(var(--primary))";

  return (
    <svg viewBox="0 0 320 230" className="w-full max-w-xs" fill="none" aria-hidden>
      {/* A mancha de luz no papel, que tira o desenho do vazio. */}
      <path
        d="M88 64C128 32 214 38 242 86C270 134 238 194 176 200C114 206 54 166 56 116C58 88 68 80 88 64Z"
        fill="hsl(var(--surface-dim))"
      />

      {/* A ficha aberta. */}
      <rect x="34" y="34" width="166" height="114" rx="3" fill={papel} stroke={tinta} strokeWidth="1.5" />
      <line x1="34" y1="54" x2="200" y2="54" stroke={tinta} strokeWidth="1.2" />
      <circle cx="46" cy="44" r="2.5" fill={tinta} />
      <circle cx="56" cy="44" r="2.5" fill={fio} />
      <circle cx="66" cy="44" r="2.5" fill={fio} />

      {/* As linhas do descritivo: a do meio em ferrugem e a que esta em foco. */}
      <rect x="52" y="70" width="94" height="8" rx="1.5" stroke={risco} strokeWidth="1.2" />
      <rect x="52" y="88" width="130" height="8" rx="1.5" stroke={ferrugem} strokeWidth="1.4" />
      <rect x="52" y="106" width="110" height="8" rx="1.5" stroke={risco} strokeWidth="1.2" />
      {/* Tracejado: a medida que ainda nao fechou. */}
      <line x1="52" y1="128" x2="146" y2="128" stroke={fio} strokeWidth="1.2" strokeDasharray="4 3" />

      {/* O lote em producao. */}
      <circle cx="42" cy="170" r="6" fill={ferrugem} stroke={tinta} strokeWidth="1.2" />
      <text x="54" y="174" fill={tinta} className="font-mono" fontSize="10" fontWeight="600">
        OP-24
      </text>

      {/* As cartelas de medida e de cor. */}
      <rect x="224" y="24" width="54" height="44" rx="3" fill={papel} stroke={tinta} strokeWidth="1.4" />
      <path d="M240 42L251 35L262 42V56H240V42Z" stroke={risco} strokeWidth="1.2" />
      <line x1="234" y1="62" x2="268" y2="62" stroke={fio} strokeWidth="1.2" />
      <rect x="236" y="88" width="54" height="44" rx="3" fill={papel} stroke={tinta} strokeWidth="1.4" />
      <circle cx="263" cy="105" r="7" stroke={ferrugem} strokeWidth="1.3" />
      <line x1="246" y1="122" x2="280" y2="122" stroke={fio} strokeWidth="1.2" />

      {/* O no que liga a ficha as cartelas. */}
      <circle cx="196" cy="122" r="20" fill={papel} stroke={tinta} strokeWidth="1.6" />
      <path d="M190 114L204 122L190 130V114Z" stroke={ferrugem} strokeWidth="1.5" strokeLinejoin="round" />

      {/* A costura. */}
      <path
        d="M126 198C144 172 158 178 170 192C182 206 198 188 214 166"
        stroke={ferrugem}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
