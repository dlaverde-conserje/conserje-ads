// Utilidades de canvas que corren en el navegador para colocar y combinar capas.

export type Box = [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0–1000

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la imagen."));
    img.src = src;
  });
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible.");
  return { canvas, ctx };
}

/** Rectángulo de los píxeles visibles (alfa > 32) de una imagen. */
function opaqueBounds(img: HTMLImageElement) {
  const { ctx } = makeCanvas(img.naturalWidth, img.naturalHeight);
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 32) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Recorta el elemento visible de una capa y lo encaja (sin deformar, centrado) en la caja
 * donde aparece en el anuncio. Devuelve una PNG transparente del tamaño del anuncio.
 */
export async function placeInBox(src: string, box: Box, width: number, height: number): Promise<string> {
  const img = await loadImage(src);
  const bounds = opaqueBounds(img);
  const { canvas, ctx } = makeCanvas(width, height);
  if (bounds) {
    const bx = (box[1] / 1000) * width;
    const by = (box[0] / 1000) * height;
    const bw = ((box[3] - box[1]) / 1000) * width;
    const bh = ((box[2] - box[0]) / 1000) * height;
    const scale = Math.min(bw / bounds.w, bh / bounds.h);
    const w = bounds.w * scale;
    const h = bounds.h * scale;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, bounds.x, bounds.y, bounds.w, bounds.h, bx + (bw - w) / 2, by + (bh - h) / 2, w, h);
  }
  return canvas.toDataURL("image/png");
}

/** Escala una imagen opaca (el fondo) al tamaño del anuncio. */
export async function fitCanvas(src: string, width: number, height: number): Promise<string> {
  const img = await loadImage(src);
  const { canvas, ctx } = makeCanvas(width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.92);
}

/** Combina las capas visibles, en orden, en una sola imagen. */
export async function composite(sources: string[], width: number, height: number): Promise<string> {
  const { canvas, ctx } = makeCanvas(width, height);
  for (const src of sources) ctx.drawImage(await loadImage(src), 0, 0, width, height);
  return canvas.toDataURL("image/png");
}

/** Miniatura recortada a la caja del elemento, para que los elementos pequeños se vean en la lista. */
export async function thumbnail(src: string, box: Box, size = 240): Promise<string> {
  const img = await loadImage(src);
  const sx = (box[1] / 1000) * img.naturalWidth;
  const sy = (box[0] / 1000) * img.naturalHeight;
  const sw = Math.max(1, ((box[3] - box[1]) / 1000) * img.naturalWidth);
  const sh = Math.max(1, ((box[2] - box[0]) / 1000) * img.naturalHeight);
  const scale = Math.min(size / sw, size / sh);
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.drawImage(img, sx, sy, sw, sh, (size - sw * scale) / 2, (size - sh * scale) / 2, sw * scale, sh * scale);
  return canvas.toDataURL("image/png");
}
