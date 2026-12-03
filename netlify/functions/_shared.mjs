import { getStore } from "@netlify/blobs";

export const store = getStore({ name: "nyx-store-data", consistency: "strong" });

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export function validNumber(value) {
  return typeof value === "string" && /^\d{3}$/.test(value) &&
    Number(value) >= 1 && Number(value) <= 300;
}
