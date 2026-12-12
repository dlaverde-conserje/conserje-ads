// Cliente mínimo de OpenRouter. Solo se usa en el servidor: la clave viene de
// OPENROUTER_API_KEY y nunca llega al navegador.

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export const DEFAULT_IMAGE_MODEL = "google/gemini-nano-banana-3";
/** Modelo de texto con visión, barato, para ubicar cada capa dentro del anuncio. */
export const VISION_MODEL = "google/gemini-3.8-flash";

export const AD_FORMATS = {
  "1:1": "Feed cuadrado (1:1)",
  "4:5": "Feed vertical (4:5)",
  "9:16": "Stories / Reels (9:16)",
} as const;
export type AdFormat = keyof typeof AD_FORMATS;

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface OpenRouterResponse {
  choices?: {
    message?: {
      content?: string | null;
      images?: { image_url: { url: string } }[];
    };
  }[];
  usage?: { cost?: number };
  error?: { message?: string };
}

export interface ModelResult {
  images: string[]; // data URLs
  text: string;
  cost: number;
}

/** Caja de un elemento en el anuncio: [ymin, xmin, ymax, xmax] normalizada 0–1000. */
export type Box = [number, number, number, number];

export interface Layer {
  src: string; // data URL
  label: string;
  box: Box;
}

const text = (t: string): ContentPart => ({ type: "text", text: t });
const image = (url: string): ContentPart => ({ type: "image_url", image_url: { url } });

function getApiKey(): string {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("Falta OPENROUTER_API_KEY en el entorno.");
  return key;
}

async function callModel(
  content: ContentPart[],
  opts: {
    model?: string;
    imageOutput?: boolean;
    aspectRatio?: AdFormat;
    background?: "auto" | "transparent";
  } = {},
): Promise<ModelResult> {
  const imageConfig: Record<string, string> = {};
  if (opts.aspectRatio) imageConfig.aspect_ratio = opts.aspectRatio;
  if (opts.background) imageConfig.background = opts.background;
  const imageOutput = opts.imageOutput ?? true;

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
      "X-Title": "El Conserje Ads",
    },
    body: JSON.stringify({
      model: opts.model ?? DEFAULT_IMAGE_MODEL,
      ...(imageOutput ? { modalities: ["image", "text"] } : {}),
      messages: [{ role: "user", content }],
      ...(Object.keys(imageConfig).length ? { image_config: imageConfig } : {}),
    }),
  });

  const data = (await res.json()) as OpenRouterResponse;
  if (!res.ok || data.error) {
    throw new Error(data.error?.message ?? `OpenRouter respondió ${res.status}`);
  }
  const message = data.choices?.[0]?.message;
  return {
    images: message?.images?.map((i) => i.image_url.url) ?? [],
    text: message?.content ?? "",
    cost: data.usage?.cost ?? 0,
  };
}

/** Genera un anuncio a partir de un brief, opcionalmente con imágenes de referencia (logo, producto). */
export function generateAd(params: {
  prompt: string;
  format: AdFormat;
  model?: string;
  referenceImages?: string[];
}): Promise<ModelResult> {
  return callModel(
    [text(params.prompt), ...(params.referenceImages ?? []).map(image)],
    { model: params.model, aspectRatio: params.format },
  );
}

function parseJsonArray<T>(raw: string): T[] {
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start < 0 || end < start) return [];
  try {
    return JSON.parse(raw.slice(start, end + 1)) as T[];
  } catch {
    return [];
  }
}

function clampBox(b: unknown): Box | null {
  if (!Array.isArray(b) || b.length !== 4 || !b.every((n) => typeof n === "number")) return null;
  const [y0, x0, y1, x1] = b.map((n) => Math.min(1000, Math.max(0, n)));
  return y1 > y0 && x1 > x0 ? [y0, x0, y1, x1] : null;
}

/**
 * Separa un anuncio en capas con Nano Banana 3.
 *
 * Probado el 2026-12-12: el modelo devuelve el fondo (con los objetos borrados) y una PNG
 * transparente por elemento, pero suele cambiar la escala y posición de cada elemento.
 * Por eso hacemos una segunda llamada barata a un modelo de visión que ubica cada capa
 * en el anuncio original; el navegador usa esa caja para volver a colocarla en su sitio.
 */
export async function decomposeLayers(params: { image: string }): Promise<{ layers: Layer[]; cost: number }> {
  const split = await callModel(
    [
      text(
        "Decompose this image into separate layers: the background first (with the foreground elements removed and filled in), " +
          "then each distinct foreground element (products, text blocks, logo, buttons). " +
          "Return each layer as a separate full-canvas PNG with transparent background, keeping every element at its original position and size.",
      ),
      image(params.image),
    ],
    { background: "auto" },
  );
  if (split.images.length < 2) throw new Error("El modelo no devolvió capas. Intenta de nuevo.");

  const [background, ...elements] = split.images;
  const locateContent: ContentPart[] = [
    text("Image A is an ad. Then come layer images, each containing one element extracted from the ad (possibly re-scaled or moved)."),
    image(params.image),
  ];
  elements.forEach((src, i) => locateContent.push(text(`Layer ${i + 1}:`), image(src)));
  locateContent.push(
    text(
      "For each layer, return where its element appears in image A. Output only JSON: " +
        '[{"layer":1,"label":"nombre corto en español","box_2d":[ymin,xmin,ymax,xmax]}] ' +
        "normalized 0-1000, tight around the element as it appears in A.",
    ),
  );
  const located = await callModel(locateContent, { model: VISION_MODEL, imageOutput: false });
  const boxes = parseJsonArray<{ layer?: number; label?: string; box_2d?: unknown }>(located.text);

  const layers: Layer[] = [{ src: background, label: "Fondo", box: [0, 0, 1000, 1000] }];
  elements.forEach((src, i) => {
    const found = boxes.find((b) => b.layer === i + 1) ?? boxes[i];
    layers.push({
      src,
      label: found?.label?.trim() || `Elemento ${i + 1}`,
      // Sin caja la capa se deja tal como vino (a lienzo completo).
      box: clampBox(found?.box_2d) ?? [0, 0, 1000, 1000],
    });
  });
  return { layers, cost: split.cost + located.cost };
}

/** Edita una sola capa con un prompt. Las capas de elementos se mantienen transparentes. */
export async function editLayer(params: {
  image: string;
  prompt: string;
  isBackground: boolean;
}): Promise<ModelResult> {
  const instruction = params.isBackground
    ? "This is the background layer of a layered ad (the foreground elements were removed). " +
      `Edit it as follows: ${params.prompt}. Keep the same framing and canvas size. Do not add text, logos or buttons.`
    : "This is one layer of a layered ad: a full-canvas PNG with a transparent background. " +
      `Edit it as follows: ${params.prompt}. Keep the element in the same position and scale on the canvas, ` +
      "keep the exact same canvas size, and return a single PNG with a transparent background (no new background).";
  const result = await callModel([text(instruction), image(params.image)], {
    background: params.isBackground ? undefined : "transparent",
  });
  if (!result.images.length) throw new Error("El modelo no devolvió la capa editada. Intenta de nuevo.");
  return result;
}
