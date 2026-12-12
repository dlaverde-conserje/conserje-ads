// Sesión basada en una contraseña compartida del equipo.
// El token de la cookie es "<expira>.<firma HMAC>" y se verifica con Web Crypto,
// así funciona igual en el proxy y en las rutas de la API.

export const SESSION_COOKIE = "conserje_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

const encoder = new TextEncoder();

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("Falta SESSION_SECRET (mínimo 16 caracteres).");
  }
  return secret;
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return Buffer.from(sig).toString("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

export async function createSessionToken(): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  return `${expires}.${await hmac(String(expires))}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [expires, sig] = token.split(".");
  if (!expires || !sig || !/^\d+$/.test(expires)) return false;
  if (Number(expires) < Date.now() / 1000) return false;
  return safeEqual(sig, await hmac(expires));
}

export async function checkPassword(input: string): Promise<boolean> {
  const expected = process.env.TEAM_PASSWORD;
  if (!expected) throw new Error("Falta TEAM_PASSWORD.");
  // Comparamos firmas para que el tiempo no dependa del largo de la contraseña.
  return safeEqual(await hmac(`pw:${input}`), await hmac(`pw:${expected}`));
}
