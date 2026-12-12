import { Suspense } from "react";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const error = params.error === "1";
  const next = typeof params.next === "string" ? params.next : "/";

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <form
        action="/api/login"
        method="post"
        className="w-full max-w-sm space-y-4 rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm"
      >
        <div>
          <h1 className="text-xl font-semibold">El Conserje · Ads</h1>
          <p className="text-sm text-neutral-500">Ingresa la contraseña del equipo.</p>
        </div>
        <input type="hidden" name="next" value={next} />
        <input
          type="password"
          name="password"
          required
          autoFocus
          placeholder="Contraseña"
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
        />
        {error && <p className="text-sm text-red-600">Contraseña incorrecta.</p>}
        <button className="w-full rounded-lg bg-neutral-900 py-2 font-medium text-white hover:bg-neutral-700">
          Entrar
        </button>
      </form>
    </main>
  );
}
