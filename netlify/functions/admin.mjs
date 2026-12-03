import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { store, json, validNumber } from "./_shared.mjs";

const SESSION_COOKIE = "nyx_admin_session";
const SESSION_SECONDS = 8 * 60 * 60;
function safeEqual(a, b) {
  return timingSafeEqual(createHash("sha256").update(String(a)).digest(), createHash("sha256").update(String(b)).digest());
}
function sign(timestamp, secret) { return createHmac("sha256", secret).update(timestamp).digest("base64url"); }
function cookieValue(request) {
  const header = request.headers.get("cookie") || "";
  const pair = header.split(";").map(part => part.trim()).find(part => part.startsWith(`${SESSION_COOKIE}=`));
  return pair ? decodeURIComponent(pair.slice(SESSION_COOKIE.length + 1)) : "";
}
function isAuthenticated(request, secret) {
  const token = cookieValue(request), dot = token.indexOf(".");
  if (dot < 1) return false;
  const timestamp = token.slice(0, dot), signature = token.slice(dot + 1);
  if (!/^\d{13}$/.test(timestamp) || !signature) return false;
  const age = Date.now() - Number(timestamp);
  if (!Number.isFinite(age) || age < 0 || age > SESSION_SECONDS * 1000) return false;
  return safeEqual(signature, sign(timestamp, secret));
}
function cookieHeader(value, maxAge = SESSION_SECONDS) {
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}
function originAllowed(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).origin === new URL(request.url).origin; }
  catch { return false; }
}

export default async function handler(request) {
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405, { Allow: "POST" });
  if (!originAllowed(request)) return json({ error: "Origem não autorizada." }, 403);
  const password = process.env.NYX_ADMIN_PASSWORD;
  const secret = process.env.NYX_SESSION_SECRET;
  if (!password || !secret || password.length < 12 || secret.length < 32) {
    return json({ error: "A administração ainda não foi configurada no Netlify." }, 503);
  }
  const action = new URL(request.url).searchParams.get("action");
  try {
    const body = await request.json().catch(() => ({}));
    if (action === "login") {
      if (typeof body.password !== "string" || !safeEqual(body.password, password)) return json({ error: "Senha incorreta." }, 401);
      const timestamp = String(Date.now()), token = `${timestamp}.${sign(timestamp, secret)}`;
      return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(token) });
    }
    if (!isAuthenticated(request, secret)) return json({ error: "Sessão administrativa inválida ou expirada. Entre novamente." }, 401);
    if (action === "logout") return json({ ok: true }, 200, { "Set-Cookie": cookieHeader("", 0) });
    const number = body.number;
    if (!validNumber(number)) return json({ error: "Informe um número entre 001 e 300." }, 400);
    if (action === "mark") {
      const result = await store.setJSON(`number:${number}`, { status: "manual", updatedAt: new Date().toISOString() }, { onlyIfNew: true });
      if (!result.modified) return json({ error: "Esse número já está ocupado. Libere-o antes de tentar novamente." }, 409);
      return json({ ok: true, number });
    }
    if (action === "release") {
      await store.delete(`number:${number}`);
      return json({ ok: true, number });
    }
    return json({ error: "Ação administrativa desconhecida." }, 400);
  } catch (error) {
    console.error("Nyx admin error:", error);
    return json({ error: "Não foi possível concluir a operação administrativa." }, 500);
  }
}
