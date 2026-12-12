"use client";

import { useEffect, useState } from "react";
import { composite, fitCanvas, placeInBox, thumbnail, type Box } from "@/lib/canvas";
import { useSpeech } from "./use-speech";

export interface EditableLayer {
  id: number;
  label: string;
  box: Box;
  src: string; // PNG/JPEG a tamaño del anuncio, ya colocada en su sitio
  thumb: string; // miniatura recortada a la caja
  history: { src: string; thumb: string }[]; // versiones anteriores para deshacer
  visible: boolean;
}

interface Props {
  layers: EditableLayer[];
  setLayers: React.Dispatch<React.SetStateAction<EditableLayer[]>>;
  width: number;
  height: number;
  onComposite: (src: string) => void;
  onCost: (cost: number) => void;
}

export function LayerEditor({ layers, setLayers, width, height, onComposite, onCost }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const speech = useSpeech(setPrompt);

  // Recompone el anuncio cada vez que cambia una capa o su visibilidad.
  useEffect(() => {
    let cancelled = false;
    composite(
      layers.filter((l) => l.visible).map((l) => l.src),
      width,
      height,
    ).then((src) => !cancelled && onComposite(src));
    return () => {
      cancelled = true;
    };
  }, [layers, width, height, onComposite]);

  const current = layers.find((l) => l.id === selected) ?? null;
  const isBackground = current?.id === 0;

  function update(id: number, patch: (l: EditableLayer) => Partial<EditableLayer>) {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch(l) } : l)));
  }

  async function applyEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!current || !prompt.trim()) return;
    speech.stop();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/edit-layer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: current.src, prompt, isBackground }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error inesperado");
      onCost(data.cost ?? 0);
      const edited: string = data.images[0];
      // El modelo puede mover o reescalar el elemento: lo devolvemos a su caja.
      const placed = isBackground
        ? await fitCanvas(edited, width, height)
        : await placeInBox(edited, current.box, width, height);
      const thumb = await thumbnail(placed, current.box);
      update(current.id, (l) => ({ src: placed, thumb, history: [...l.history, { src: l.src, thumb: l.thumb }] }));
      setPrompt("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function undo() {
    if (!current?.history.length) return;
    update(current.id, (l) => ({ ...l.history[l.history.length - 1], history: l.history.slice(0, -1) }));
  }

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-medium">Capas</h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {layers.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              onClick={() => {
                setSelected(l.id === selected ? null : l.id);
                setError(null);
              }}
              className={`w-full overflow-hidden rounded-lg border-2 text-left ${
                l.id === selected ? "border-neutral-900" : "border-transparent"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={l.thumb}
                alt={l.label}
                className={`aspect-square w-full bg-[repeating-conic-gradient(#bdbdbd_0_25%,#8f8f8f_0_50%)] bg-[length:16px_16px] object-contain ${
                  l.visible ? "" : "opacity-30"
                }`}
              />
            </button>
            <div className="mt-1 flex items-center justify-between gap-1 text-xs">
              <span className="truncate" title={l.label}>
                {l.label}
              </span>
              <button
                type="button"
                onClick={() => update(l.id, (x) => ({ visible: !x.visible }))}
                className="shrink-0 text-neutral-500 hover:text-neutral-900"
              >
                {l.visible ? "Ocultar" : "Mostrar"}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {current ? (
        <form onSubmit={applyEdit} className="space-y-2 rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-sm">
            Editar: <strong>{current.label}</strong>
          </p>
          <div className="flex gap-2">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={2}
              placeholder={
                isBackground
                  ? "Ej.: cambia el fondo por una playa al atardecer"
                  : "Ej.: hazla roja / cambia el texto por 'Pide ahora'"
              }
              className="flex-1 rounded-lg border border-neutral-300 p-2 text-sm outline-none focus:border-neutral-900"
            />
            {speech.supported && (
              <button
                type="button"
                onClick={speech.listening ? speech.stop : speech.start}
                title="Dictar por voz"
                className={`shrink-0 rounded-lg border px-3 text-sm ${
                  speech.listening ? "border-red-500 bg-red-50 text-red-600" : "border-neutral-300"
                }`}
              >
                {speech.listening ? "■ Detener" : "🎙 Voz"}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={busy || !prompt.trim()}
              className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? "Editando capa…" : "Aplicar cambio"}
            </button>
            <button
              type="button"
              onClick={undo}
              disabled={busy || !current.history.length}
              className="rounded-lg border px-3 py-1.5 text-sm disabled:opacity-40"
            >
              Deshacer
            </button>
          </div>
          {(error || speech.error) && <p className="text-sm text-red-600">{error ?? speech.error}</p>}
        </form>
      ) : (
        <p className="text-xs text-neutral-500">Toca una capa para editarla con texto o voz.</p>
      )}
    </div>
  );
}

/** Convierte la respuesta de /api/layers en capas colocadas en su sitio. */
export async function prepareLayers(
  raw: { src: string; label: string; box: Box }[],
  width: number,
  height: number,
): Promise<EditableLayer[]> {
  return Promise.all(
    raw.map(async (l, i) => {
      const src = i === 0 ? await fitCanvas(l.src, width, height) : await placeInBox(l.src, l.box, width, height);
      return { id: i, label: l.label, box: l.box, src, thumb: await thumbnail(src, l.box), history: [], visible: true };
    }),
  );
}
