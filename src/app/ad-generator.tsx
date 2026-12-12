"use client";

import { useCallback, useState } from "react";
import { loadImage } from "@/lib/canvas";
import { LayerEditor, prepareLayers, type EditableLayer } from "./layer-editor";

const FORMATS = [
  { value: "1:1", label: "Feed 1:1" },
  { value: "4:5", label: "Feed 4:5" },
  { value: "9:16", label: "Stories 9:16" },
];

export function AdGenerator() {
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState("1:1");
  const [image, setImage] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 1024, height: 1024 });
  const [layers, setLayers] = useState<EditableLayer[]>([]);
  const [composed, setComposed] = useState<string | null>(null);
  const [busy, setBusy] = useState<"generate" | "layers" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cost, setCost] = useState<number | null>(null);

  const onComposite = useCallback((src: string) => setComposed(src), []);
  const onCost = useCallback((c: number) => setCost(c), []);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({ error: `Error ${res.status}` }));
    if (!res.ok) throw new Error(data.error ?? "Error inesperado");
    return data;
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy("generate");
    setError(null);
    setLayers([]);
    setComposed(null);
    try {
      const data = await post("/api/generate", { prompt, format });
      const src: string | undefined = data.images[0];
      setCost(data.cost ?? null);
      if (!src) throw new Error("El modelo no devolvió imagen.");
      const img = await loadImage(src);
      setSize({ width: img.naturalWidth, height: img.naturalHeight });
      setImage(src);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function splitLayers() {
    if (!image) return;
    setBusy("layers");
    setError(null);
    try {
      const data = await post("/api/layers", { image });
      setCost(data.cost ?? null);
      setLayers(await prepareLayers(data.layers, size.width, size.height));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const preview = layers.length && composed ? composed : image;

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1.2fr]">
      <div className="space-y-6">
        <form onSubmit={generate} className="space-y-4">
          <label className="block">
            <span className="text-sm font-medium">Brief</span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={5}
              required
              placeholder="Ej.: Anuncio para Café Altura, taza sobre mesa de madera, titular 'Despierta tu día', botón naranja 'Compra ya'."
              className="mt-1 w-full rounded-lg border border-neutral-300 p-3 outline-none focus:border-neutral-900"
            />
          </label>
          <div className="flex gap-2">
            {FORMATS.map((f) => (
              <button
                type="button"
                key={f.value}
                onClick={() => setFormat(f.value)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  format === f.value ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            disabled={busy !== null}
            className="w-full rounded-lg bg-neutral-900 py-2 font-medium text-white disabled:opacity-50"
          >
            {busy === "generate" ? "Generando… (puede tardar ~1 min)" : "Generar anuncio"}
          </button>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {cost !== null && (
            <p className="text-xs text-neutral-500">Costo de la última llamada: US${cost.toFixed(3)}</p>
          )}
        </form>

        {layers.length > 0 && (
          <LayerEditor
            layers={layers}
            setLayers={setLayers}
            width={size.width}
            height={size.height}
            onComposite={onComposite}
            onCost={onCost}
          />
        )}
      </div>

      <section className="space-y-4">
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Anuncio" className="w-full rounded-xl border" />
            <div className="flex gap-2">
              <a href={preview} download="anuncio" className="rounded-lg border px-3 py-1.5 text-sm">
                Descargar
              </a>
              {layers.length === 0 && (
                <button
                  onClick={splitLayers}
                  disabled={busy !== null}
                  className="rounded-lg border px-3 py-1.5 text-sm disabled:opacity-50"
                >
                  {busy === "layers" ? "Separando capas… (~1–2 min)" : "Separar en capas para editar"}
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="flex aspect-square items-center justify-center rounded-xl border border-dashed text-sm text-neutral-400">
            El anuncio aparecerá aquí
          </div>
        )}
      </section>
    </div>
  );
}
