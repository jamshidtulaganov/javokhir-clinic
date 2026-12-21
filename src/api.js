// Talks to the Google Apps Script Web App. Without VITE_API_URL it runs a
// browser-only demo backend (localStorage) with the same actions.
import { mockCall } from "./mock.js";

const API_URL = (import.meta.env.VITE_API_URL || "").trim();
export const isDemo = !API_URL;

const TOKEN_KEY = "cf-admin-token";
export const getToken = () => sessionStorage.getItem(TOKEN_KEY) || "";
export const setToken = (t) => (t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

export async function call(action, data = {}) {
  const payload = { action, token: getToken(), ...data };
  if (isDemo) return mockCall(payload);
  let res;
  try {
    res = await fetch(API_URL, {
      method: "POST",
      // text/plain keeps this a "simple" request, so Apps Script needs no CORS preflight
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError("Internet aloqasi yo‘q yoki server javob bermadi", "NETWORK");
  }
  const json = await res.json().catch(() => null);
  if (!json) throw new ApiError("Serverdan noto‘g‘ri javob keldi", "SERVER");
  if (!json.ok) {
    if (json.error === "AUTH") setToken("");
    throw new ApiError(json.message || json.error || "Xatolik", json.error);
  }
  return json.data;
}

/** Shrinks a picked photo to max 800px JPEG before upload. */
export function resizePhoto(file, max = 800) {
  return new Promise((resolve, reject) => {
    if (!/^image\//.test(file.type)) return reject(new Error("Faqat rasm fayli"));
    if (file.size > 10 * 1024 * 1024) return reject(new Error("Rasm 10 MB dan katta"));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Rasmni o‘qib bo‘lmadi"));
    };
    img.src = url;
  });
}
