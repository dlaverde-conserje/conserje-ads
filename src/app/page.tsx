import { AdGenerator } from "./ad-generator";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 p-6">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">El Conserje · Creador de anuncios</h1>
          <p className="text-sm text-neutral-500">Prototipo interno. Modelo: Nano Banana 3 vía OpenRouter.</p>
        </div>
        <form action="/api/logout" method="post">
          <button className="text-sm text-neutral-500 hover:text-neutral-900">Salir</button>
        </form>
      </header>
      <AdGenerator />
    </main>
  );
}
