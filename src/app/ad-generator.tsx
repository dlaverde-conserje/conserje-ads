"use client";

import { useState } from "react";

const FORMATS = [
  { value: "1:1", label: "Feed 1:1" },
  { value: "4:5", label: "Feed 4:5" },
  { value: "9:16", label: "Stories 9:16" },
];

export function AdGenerator() {
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState("1:1");
  const [image, setImage] = useState<string | null>(null);
  const [layers, setLayers] = useState<string[]>([]);
  const [busy, setBusy] = useState<"generate" | "layers" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cost, setCost] = useState<number | null>(null);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Error inesperado");
    return data as { images: string[]; cost?: number };
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy("generate");
    setError(null);
    setLayers([]);
    try {
      const data = await post("/api/generate", { prompt, format });
      setImage(data.images[0] ?? null);
      setCost(data.cost ?? null);
      if (!data.images.length) setError("El modelo no devolvió imagen.");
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
      setLayers(data.images);
      setCost(data.cost ?? null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1.2fr]">
      <form onSubmit={generate} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Brief</span>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={6}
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
        {cost !== null && <p className="text-xs text-neutral-500">Costo de la última llamada: US${cost.toFixed(3)}</p>}
      </form>

      <section className="space-y-4">
        {image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="Anuncio generado" className="w-full rounded-xl border" />
            <div className="flex gap-2">
              <a href={image} download="anuncio" className="rounded-lg border px-3 py-1.5 text-sm">
                Descargar
              </a>
              <button
                onClick={splitLayers}
                disabled={busy !== null}
                className="rounded-lg border px-3 py-1.5 text-sm disabled:opacity-50"
              >
                {busy === "layers" ? "Separando capas…" : "Separar en capas (beta)"}
              </button>
            </div>
            {layers.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {layers.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={i}
                    src={src}
                    alt={`Capa ${i + 1}`}
                    className="rounded-lg border bg-[repeating-conic-gradient(#e5e5e5_0_25%,#fff_0_50%)] bg-[length:16px_16px]"
                  />
                ))}
              </div>
            )}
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
