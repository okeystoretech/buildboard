"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, CameraOff, QrCode, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { estiloCampo } from "@/components/ui/field";
import { extrairCpfDoQr, type RoloNaTela } from "@/lib/rolos";
import { cn } from "@/lib/utils";

interface BarcodeResult {
  readonly rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<readonly BarcodeResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

function obterBarcodeDetector(): BarcodeDetectorConstructor | null {
  if (typeof window === "undefined") return null;
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  return typeof ctor === "function" ? ctor : null;
}

type DecodificadorJsQr = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { inversionAttempts?: "dontInvert" | "onlyInvert" | "attemptBoth" | "invertFirst" },
) => { data: string } | null;

const MAX_LADO_CANVAS_QR = 640;

/**
 * Decodifica um quadro do <video> via Canvas + jsQR.
 * Garante leitura de QR Code por câmera em iPhone (iOS Safari) e Firefox,
 * onde a API nativa BarcodeDetector não está disponível.
 *
 * Usa `inversionAttempts: "dontInvert"` porque as etiquetas impressas são
 * sempre preto-no-branco, cortando ~50% do tempo de CPU na main thread.
 */
function lerQrNoCanvas(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  jsQR: DecodificadorJsQr,
): string | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw === 0 || vh === 0) return null;

  // Limita pelo maior lado (importante no iPhone em modo retrato, ex.: 1080x1920 -> 360x640)
  const maiorLado = Math.max(vw, vh);
  const escala = maiorLado > MAX_LADO_CANVAS_QR ? MAX_LADO_CANVAS_QR / maiorLado : 1;
  const largura = Math.max(1, Math.round(vw * escala));
  const altura = Math.max(1, Math.round(vh * escala));
  if (canvas.width !== largura) canvas.width = largura;
  if (canvas.height !== altura) canvas.height = altura;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, largura, altura);
  const imagem = ctx.getImageData(0, 0, largura, altura);
  const resultado = jsQR(imagem.data, largura, altura, { inversionAttempts: "dontInvert" });
  return resultado?.data ? resultado.data.trim() : null;
}

export function DialogoLeitorQr({
  rolos,
  aoSelecionarRolo,
  aoFechar,
}: {
  rolos: readonly RoloNaTela[];
  aoSelecionarRolo: (rolo: RoloNaTela) => void;
  aoFechar: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const ultimaDeteccaoRef = useRef<number>(0);
  const ultimoInvalidoRef = useRef<string>("");
  const sessaoCameraRef = useRef<number>(0);
  const localizarRef = useRef<(valorBruto: string) => boolean>(() => false);

  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [avisoCamera, setAvisoCamera] = useState<string | null>(null);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [iniciandoCamera, setIniciandoCamera] = useState(false);

  const pararCamera = useCallback(() => {
    sessaoCameraRef.current += 1;
    ultimaDeteccaoRef.current = 0;
    ultimoInvalidoRef.current = "";
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (canvasRef.current) {
      // Libera backing store de GPU no iOS Safari
      canvasRef.current.width = 0;
      canvasRef.current.height = 0;
      canvasRef.current = null;
    }
    setCameraAtiva(false);
    setIniciandoCamera(false);
  }, []);

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
    inputRef.current?.focus();
    return () => {
      pararCamera();
    };
  }, [pararCamera]);

  const localizarPorTexto = useCallback(
    (valorBruto: string): boolean => {
      const cpf = extrairCpfDoQr(valorBruto);
      if (!cpf) {
        setErro(
          "Código inválido. Leia um QR Code da etiqueta (ex.: BB-ROLO:6851) ou digite o número do CPF do rolo.",
        );
        return false;
      }

      const encontrado = rolos.find((r) => r.cpf.trim().toUpperCase() === cpf);
      if (!encontrado) {
        setErro(`Nenhum rolo cadastrado com o CPF ${cpf}. Confira a etiqueta e tente novamente.`);
        return false;
      }

      setErro(null);
      pararCamera();
      aoSelecionarRolo(encontrado);
      return true;
    },
    [rolos, pararCamera, aoSelecionarRolo],
  );

  useEffect(() => {
    localizarRef.current = localizarPorTexto;
  }, [localizarPorTexto]);

  // Acopla o stream ao <video> somente apos o commit do DOM (evita tela preta no React 19 / iOS)
  useEffect(() => {
    if (!cameraAtiva) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;

    const sessaoAtual = sessaoCameraRef.current;
    video.muted = true;
    video.setAttribute("playsinline", "true");
    video.srcObject = stream;

    const iniciarLeitura = async () => {
      try {
        await video.play();
      } catch (e) {
        if (sessaoCameraRef.current !== sessaoAtual) return;
        if (!(e instanceof DOMException && e.name === "AbortError")) {
          setAvisoCamera(
            "Não foi possível iniciar o vídeo da câmera (verifique se o Modo Pouca Energia está ativo) ou digite o CPF acima.",
          );
          return;
        }
      }
      if (sessaoCameraRef.current !== sessaoAtual) return;

      const Detector = obterBarcodeDetector();
      let detectorNativo: BarcodeDetectorLike | null = null;
      if (Detector) {
        try {
          detectorNativo = new Detector({ formats: ["qr_code"] });
        } catch {
          detectorNativo = null;
        }
      }

      let jsQrDecodificador: DecodificadorJsQr | null = null;
      if (!detectorNativo) {
        const mod = await import("jsqr");
        if (sessaoCameraRef.current !== sessaoAtual) return;
        jsQrDecodificador = mod.default;
        if (!canvasRef.current) {
          canvasRef.current = document.createElement("canvas");
        }
      }

      const processarValorLido = (raw: string): boolean => {
        const limpo = raw.trim();
        if (limpo === "" || limpo === ultimoInvalidoRef.current) return false;
        setCodigo(limpo);
        if (localizarRef.current(limpo)) return true;
        ultimoInvalidoRef.current = limpo;
        return false;
      };

      const lerQuadro = async (agora: number) => {
        if (sessaoCameraRef.current !== sessaoAtual || !streamRef.current || !videoRef.current) return;
        if (agora - ultimaDeteccaoRef.current >= 200 && videoRef.current.readyState >= 2) {
          ultimaDeteccaoRef.current = agora;
          try {
            if (detectorNativo) {
              const codigos = await detectorNativo.detect(videoRef.current);
              if (sessaoCameraRef.current !== sessaoAtual) return;
              for (const item of codigos) {
                if (item.rawValue && processarValorLido(item.rawValue)) return;
              }
            } else if (jsQrDecodificador && canvasRef.current) {
              const lido = lerQrNoCanvas(videoRef.current, canvasRef.current, jsQrDecodificador);
              if (lido && processarValorLido(lido)) return;
            }
          } catch {
            // Ignora falhas transitorias de leitura de quadro
          }
        }
        if (sessaoCameraRef.current === sessaoAtual && streamRef.current) {
          rafRef.current = requestAnimationFrame(lerQuadro);
        }
      };

      rafRef.current = requestAnimationFrame(lerQuadro);
    };

    void iniciarLeitura();
  }, [cameraAtiva]);

  const aoEnviarFormulario = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    localizarPorTexto(codigo);
  };

  const ativarCamera = async () => {
    setErro(null);
    setAvisoCamera(null);
    ultimoInvalidoRef.current = "";

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setAvisoCamera(
        "A câmera no celular exige conexão segura (HTTPS). Acesse o sistema por https:// ou digite o CPF do rolo acima.",
      );
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setAvisoCamera(
        "Este navegador ou contexto não permite acesso à câmera. Use um leitor óptico USB ou digite o CPF do rolo acima.",
      );
      return;
    }

    const sessaoAtual = ++sessaoCameraRef.current;
    setIniciandoCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (sessaoCameraRef.current !== sessaoAtual) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      streamRef.current = stream;
      setCameraAtiva(true);
      setIniciandoCamera(false);
    } catch (e) {
      if (sessaoCameraRef.current !== sessaoAtual) return;
      pararCamera();
      const mensagem =
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Permissão de câmera negada. Libere o acesso no navegador ou digite o código do rolo acima."
          : "Não foi possível abrir a câmera deste dispositivo. Use o leitor óptico USB ou digite o código acima.";
      setAvisoCamera(mensagem);
    }
  };

  const fechar = () => {
    pararCamera();
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={() => {
        pararCamera();
        aoFechar();
      }}
      aria-labelledby="leitor-qr-titulo"
      className="m-auto w-[min(34rem,95vw)] max-h-[92dvh] rounded-md border border-outline-variant bg-surface-container-lowest p-0 text-on-surface backdrop:bg-inverse-surface/40 open:flex flex-col"
    >
      <div className="flex items-start justify-between gap-gutter-sm border-b border-outline-variant px-gutter-md py-gutter-sm sm:items-center sm:gap-gutter-md sm:px-gutter-lg sm:py-gutter-md">
        <div className="flex min-w-0 items-start gap-gutter-sm">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-container text-primary">
            <QrCode className="size-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <h2 id="leitor-qr-titulo" className="font-headline text-headline-md text-on-surface">
              Ler QR Code do rolo
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Bipe com leitor óptico USB, digite o CPF da etiqueta ou use a câmera do dispositivo.
            </p>
          </div>
        </div>
        <Button
          variant="icon"
          size="icon"
          onClick={fechar}
          aria-label="Fechar leitor de QR Code"
          className="shrink-0"
        >
          <X className="size-[18px]" aria-hidden />
        </Button>
      </div>

      <div className="space-y-4 overflow-y-auto px-gutter-md py-gutter-md sm:px-gutter-lg">
        <form onSubmit={aoEnviarFormulario} className="space-y-3">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="leitor-qr-input" className="font-body text-label-sm text-on-surface-variant">
              Código do QR ou CPF do rolo
            </label>
            <div className="flex flex-col gap-gutter-sm sm:flex-row">
              <input
                ref={inputRef}
                id="leitor-qr-input"
                type="text"
                value={codigo}
                onChange={(e) => {
                  setCodigo(e.target.value);
                  if (erro) setErro(null);
                }}
                placeholder="Ex.: BB-ROLO:6851 ou 6851"
                autoComplete="off"
                className={cn(estiloCampo, "w-full font-mono text-mono-sm")}
              />
              <Button type="submit" variant="primary" className="w-full shrink-0 sm:w-auto">
                <Search className="size-4" aria-hidden />
                Localizar
              </Button>
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              Com leitor USB conectado, basta apontar para a etiqueta — o leitor preenche e confirma com Enter.
            </p>
          </div>
        </form>

        {erro ? (
          <div
            role="alert"
            className="rounded-md border border-error bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
          >
            {erro}
          </div>
        ) : null}

        <div className="border-t border-outline-variant pt-4">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="min-w-0">
              <h3 className="font-headline text-title-md text-on-surface">Leitura pela câmera</h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                Aponte a câmera traseira para o QR Code na base da etiqueta.
              </p>
            </div>
            {cameraAtiva ? (
              <Button variant="secondary" size="sm" onClick={pararCamera} className="w-full sm:w-auto">
                <CameraOff className="size-4" aria-hidden />
                Desativar câmera
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={ativarCamera}
                carregando={iniciandoCamera}
                className="w-full sm:w-auto"
              >
                <Camera className="size-4" aria-hidden />
                Ativar câmera
              </Button>
            )}
          </div>

          {avisoCamera ? (
            <div
              role="status"
              className="mt-3 rounded-md border border-outline-variant bg-surface-container-low px-4 py-3 font-body text-body-sm text-on-surface-variant"
            >
              {avisoCamera}
            </div>
          ) : null}

          {cameraAtiva ? (
            <div className="relative mt-3 overflow-hidden rounded-md border border-outline-variant bg-inverse-surface">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="aspect-[4/3] w-full object-cover"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className="h-40 w-40 rounded-md border-2 border-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] sm:h-44 sm:w-44" />
              </div>
              <p className="absolute inset-x-0 bottom-2 text-center font-body text-label-sm text-inverse-on-surface drop-shadow">
                Centralize o QR Code dentro do quadro
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-md py-gutter-sm sm:px-gutter-lg sm:py-gutter-md">
        <Button variant="ghost" onClick={fechar}>
          Fechar
        </Button>
      </div>
    </dialog>
  );
}
