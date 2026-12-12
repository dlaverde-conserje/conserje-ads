// Cliente mínimo de OpenRouter. Solo se usa en el servidor: la clave viene de
// OPENROUTER_API_KEY y nunca llega al navegador.

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export const DEFAULT_IMAGE_MODEL = "google/gemini-nano-banana-3";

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

export interface ImageResult {
  images: string[]; // data URLs
  text: string;
  cost?: number;
}

function getApiKey(): string {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("Falta OPENROUTER_API_KEY en el entorno.");
  return key;
}

async function callImageModel(
  content: ContentPart[],
  opts: { model?: string; aspectRatio?: AdFormat; background?: "auto" } = {},
): Promise<ImageResult> {
  const imageConfig: Record<string, string> = {};
  if (opts.aspectRatio) imageConfig.aspect_ratio = opts.aspectRatio;
  if (opts.background) imageConfig.background = opts.background;

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
      "X-Title": "El Conserje Ads",
    },
    body: JSON.stringify({
      model: opts.model ?? DEFAULT_IMAGE_MODEL,
      modalities: ["image", "text"],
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
    cost: data.usage?.cost,
  };
}

/** Genera un anuncio a partir de un brief, opcionalmente con imágenes de referencia (logo, producto). */
export function generateAd(params: {
  prompt: string;
  format: AdFormat;
  model?: string;
  referenceImages?: string[];
}): Promise<ImageResult> {
  const content: ContentPart[] = [
    { type: "text", text: params.prompt },
    ...(params.referenceImages ?? []).map(
      (url): ContentPart => ({ type: "image_url", image_url: { url } }),
    ),
  ];
  return callImageModel(content, { model: params.model, aspectRatio: params.format });
}

/**
 * Separa un anuncio en capas (fondo + objetos) con Nano Banana 3.
 * Probado el 2026-12-12 vía OpenRouter: devuelve el fondo (JPEG) y una PNG
 * transparente a lienzo completo por cada elemento pedido.
 */
export function decomposeLayers(params: { image: string; elements?: string[] }): Promise<ImageResult> {
  const list = params.elements?.length
    ? `the background, ${params.elements.join(", ")}`
    : "the background and each distinct foreground element (products, text blocks, logo, buttons)";
  const prompt =
    `Decompose this image into separate layers: ${list}. ` +
    "Return each layer as a separate full-canvas PNG with transparent background, background layer first.";
  return callImageModel(
    [
      { type: "text", text: prompt },
      { type: "image_url", image_url: { url: params.image } },
    ],
    { model: DEFAULT_IMAGE_MODEL, background: "auto" },
  );
}
