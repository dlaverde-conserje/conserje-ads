import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/session";
import { editLayer } from "@/lib/openrouter";

export const maxDuration = 120;

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    image?: string;
    prompt?: string;
    isBackground?: boolean;
  } | null;
  const prompt = body?.prompt?.trim();
  if (!body?.image?.startsWith("data:image/")) {
    return NextResponse.json({ error: "Falta la capa (data URL)." }, { status: 400 });
  }
  if (!prompt) return NextResponse.json({ error: "Describe el cambio." }, { status: 400 });
  try {
    return NextResponse.json(
      await editLayer({ image: body.image, prompt, isBackground: Boolean(body.isBackground) }),
    );
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
