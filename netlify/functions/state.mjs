import { store, json } from "./_shared.mjs";

export default async function handler() {
  try {
    const { blobs } = await store.list({ prefix: "number:" });
    const numbers = {};
    await Promise.all(blobs.map(async ({ key }) => {
      const value = await store.get(key, { type: "json" });
      if (value && (value.status === "reserved" || value.status === "manual")) {
        const number = key.slice("number:".length);
        if (/^\d{3}$/.test(number) && Number(number) >= 1 && Number(number) <= 300) {
          numbers[number] = { status: value.status };
        }
      }
    }));
    return json({ numbers });
  } catch (error) {
    console.error("Nyx state error:", error);
    return json({ error: "Não foi possível carregar os números." }, 500);
  }
}
