"use client";

import {
  CAPTURE_IMAGE_ERROR,
  CAPTURE_TOO_LONG_ERROR,
  renderCardPng,
  waitForImages,
  writeCapturePngToClipboard,
} from "@/app/questoes/[id]/preview/question-image-capture";

// Botão "Copiar questão" do Modo Print (captura para slide). Copia como PNG exatamente o
// retângulo 16:9 do PrintSlideFrame, com o mesmo motor de captura do Modo Apresentação de
// Questões (html2canvas + ClipboardItem com Promise). PrintSlideFrame e PrintSlideScaler não
// mudam: a tela continua igual; o ajuste para caber o conteúdo inteiro só acontece no clone
// que o html2canvas desenha.

// Fonte mínima aceita na imagem: 1/96 da largura do slide (~10 pt num slide de 13,33"). É relativa
// ao slide (a imagem é escalada no PowerPoint), então não depende da resolução da janela.
const LEGIBLE_FONT_RATIO = 1 / 96;

export const SLIDE_NOT_FOUND_ERROR = "Não foi possível localizar a questão exibida. Nada foi copiado.";
export const SLIDE_TOO_LONG_ERROR =
  "A questão não cabe inteira em um slide com fonte legível. Nada foi copiado para não cortar o conteúdo.";
export const SLIDE_RENDER_ERROR = "Não foi possível copiar a imagem. Tente novamente.";
const KNOWN_ERRORS = new Set([SLIDE_NOT_FOUND_ERROR, SLIDE_TOO_LONG_ERROR, CAPTURE_IMAGE_ERROR, CAPTURE_TOO_LONG_ERROR]);

// O Tailwind 4 gera as cores das classes em lab()/oklch(), que o html2canvas 1.4.1 não interpreta
// ("unsupported color function"): a captura do slide falhava inteira. No clone, cada cor nessas
// funções vira o rgb() equivalente, medido pelo próprio canvas do navegador. A tela não muda.
const MODERN_COLOR = /\b(?:oklab|oklch|lab|lch|color)\([^()]*\)/gi;
const COLOR_PROPERTIES = [
  "color",
  "background-color",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "column-rule-color",
  "box-shadow",
  "text-shadow",
  "background-image",
  "fill",
  "stroke",
];

function colorConverter(doc: Document) {
  const canvas = doc.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const cache = new Map<string, string>();
  return (value: string) =>
    value.replace(MODERN_COLOR, (color) => {
      const known = cache.get(color);
      if (known) return known;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      const rgb = a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;
      cache.set(color, rgb);
      return rgb;
    });
}

function convertModernColors(root: HTMLElement) {
  const view = root.ownerDocument.defaultView!;
  const convert = colorConverter(root.ownerDocument);
  for (const element of [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))]) {
    const style = view.getComputedStyle(element);
    for (const property of COLOR_PROPERTIES) {
      const value = style.getPropertyValue(property);
      if (value && MODERN_COLOR.test(value)) {
        MODERN_COLOR.lastIndex = 0;
        element.style.setProperty(property, convert(value), "important");
      }
      MODERN_COLOR.lastIndex = 0;
    }
  }
}

type SlideParts = { article: HTMLElement; available: HTMLElement; content: HTMLElement };

export function findSlideFrame(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".slide-mode .slide-stage > div");
}

// article.slide-question > [metadados, PrintSlideScaler(área disponível > conteúdo medido)]
function slideParts(root: HTMLElement): SlideParts | null {
  const article = root.querySelector<HTMLElement>(".slide-question");
  const available = article?.lastElementChild as HTMLElement | null | undefined;
  const content = available?.firstElementChild as HTMLElement | null | undefined;
  return article && available && content ? { article, available, content } : null;
}

// Mede num clone fora da tela, com as mesmas dimensões e estilos, o tamanho de fonte com que o
// conteúdo inteiro cabe no slide: o da tela quando já cabe; senão o maior entre o mínimo legível
// e o da tela. Se nem o mínimo legível couber, recusa (nunca corta em silêncio).
export async function measureCaptureFontSize(frame: HTMLElement): Promise<number> {
  // Questão que já cabe na tela (mesmo critério do PrintSlideScaler): a imagem usa exatamente a fonte exibida.
  const live = slideParts(frame);
  if (!live) throw new Error(SLIDE_NOT_FOUND_ERROR);
  const liveFont = parseFloat(live.content.style.fontSize) || parseFloat(window.getComputedStyle(live.content).fontSize);
  if (live.content.scrollHeight <= live.available.clientHeight) return liveFont;

  const { width, height } = frame.getBoundingClientRect();
  const clone = frame.cloneNode(true) as HTMLElement;
  clone.setAttribute("aria-hidden", "true");
  clone.style.position = "fixed";
  clone.style.left = "-100000px";
  clone.style.top = "0";
  clone.style.width = `${width}px`;
  clone.style.height = `${height}px`;
  clone.style.pointerEvents = "none";
  (frame.closest(".slide-mode") || document.body).appendChild(clone);
  try {
    const parts = slideParts(clone);
    if (!parts) throw new Error(SLIDE_NOT_FOUND_ERROR);
    await waitForImages(clone);
    parts.article.style.overflow = "hidden";
    const fitsAt = (fontSize: number) => {
      parts.content.style.fontSize = `${fontSize}px`;
      return parts.content.scrollHeight <= parts.available.clientHeight;
    };
    const current = liveFont;
    if (fitsAt(current)) return current;

    const floor = width * LEGIBLE_FONT_RATIO;
    if (floor >= current || !fitsAt(floor)) throw new Error(SLIDE_TOO_LONG_ERROR);

    let lo = floor;
    let hi = current;
    for (let i = 0; i < 14 && hi - lo >= 0.2; i++) {
      const mid = (lo + hi) / 2;
      if (fitsAt(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  } finally {
    clone.remove();
  }
}

export async function renderSlidePng(frame: HTMLElement): Promise<Blob> {
  try {
    await waitForImages(frame);
    await document.fonts?.ready;
    const fontSize = await measureCaptureFontSize(frame);
    return await renderCardPng(frame, (clone) => {
      const parts = slideParts(clone);
      if (parts) {
        // Sem barra de rolagem e sempre a partir do topo; a fonte é a medida acima.
        parts.article.style.overflow = "hidden";
        parts.article.scrollTop = 0;
        parts.content.style.fontSize = `${fontSize}px`;
      }
      convertModernColors(clone);
      // O retângulo 16:9 costuma ter tamanho fracionário e o html2canvas dimensiona o canvas pelo
      // clone: sem arredondar, a última linha/coluna sairia parcialmente transparente (< 1 px).
      const { width, height } = frame.getBoundingClientRect();
      clone.style.width = `${Math.ceil(width)}px`;
      clone.style.height = `${Math.ceil(height)}px`;
    });
  } catch (error) {
    if (error instanceof Error && KNOWN_ERRORS.has(error.message)) throw error;
    // Detalhe técnico só no console (sem dados da questão); o usuário recebe a mensagem clara.
    console.error("[Modo Print] Falha ao gerar a imagem do slide", error);
    throw new Error(SLIDE_RENDER_ERROR);
  }
}

// Chamada direto no clique: o PNG é gerado dentro da Promise entregue ao ClipboardItem.
export function copySlideQuestionToClipboard() {
  return writeCapturePngToClipboard(() => {
    const frame = findSlideFrame();
    return frame ? renderSlidePng(frame) : Promise.reject(new Error(SLIDE_NOT_FOUND_ERROR));
  });
}
