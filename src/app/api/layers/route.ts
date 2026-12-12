import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/session";
import { decomposeLayers } from "@/lib/openrouter";

export const maxDuration = 180;

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    image?: string;
    elements?: string[];
  } | null;
  if (!body?.image?.startsWith("data:image/")) {
    return NextResponse.json({ error: "Falta la imagen (data URL)." }, { status: 400 });
  }
  try {
    return NextResponse.json(await decomposeLayers({ image: body.image, elements: body.elements }));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
