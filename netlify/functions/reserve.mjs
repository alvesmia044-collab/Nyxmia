import { store, json, validNumber } from "./_shared.mjs";

export default async function handler(request) {
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405, { Allow: "POST" });
  try {
    const body = await request.json();
    const number = body?.number;
    if (!validNumber(number)) return json({ error: "Escolha um número entre 001 e 300." }, 400);
    // Chave individual + onlyIfNew impede duas reservas simultâneas do mesmo número.
    const result = await store.setJSON(`number:${number}`, {
      status: "reserved", createdAt: new Date().toISOString()
    }, { onlyIfNew: true });
    if (!result.modified) return json({ error: "Esse número já foi escolhido. Escolha outro." }, 409);
    return json({ ok: true, number });
  } catch (error) {
    console.error("Nyx reserve error:", error);
    return json({ error: "Não foi possível registrar a escolha. Tente novamente." }, 500);
  }
}
