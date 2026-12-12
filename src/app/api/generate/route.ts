import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/session";
import { AD_FORMATS, generateAd, type AdFormat } from "@/lib/openrouter";

export const maxDuration = 120;

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    prompt?: string;
    format?: string;
    model?: string;
  } | null;

  const prompt = body?.prompt?.trim();
  if (!prompt) return NextResponse.json({ error: "Escribe un brief." }, { status: 400 });
  const format = (body?.format && body.format in AD_FORMATS ? body.format : "1:1") as AdFormat;

  try {
    const result = await generateAd({ prompt, format, model: body?.model });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
