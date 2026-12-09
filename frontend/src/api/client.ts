import { queueFeedback, flushOfflineQueue } from "./offlineQueue";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export type RecommendationRequest = {
  soil: "black" | "red" | "alluvial" | "sandy" | "laterite" | "clay";
  season: "kharif" | "rabi" | "zaid";
  rain: "low" | "medium" | "high";
  water: "rainfed" | "borewell" | "canal" | "tank" | "drip";
  lang: string;
  soil_card?: { n: number; p: number; k: number; ph: number };
};

export type RecommendationResponse = {
  results: Array<{
    name: string;
    local: Record<string, string>;
    tone: string;
    score: number;
    fit: string;
    reason: string;
    facts: Array<{ icon: "soil" | "calendar" | "rain" | "water"; label: string; value: string }>;
    why: string[];
    warning: string;
    sowing: [number, number];
    water: string;
    duration: string;
    risk: string;
    ml_agreement?: number;
  }>;
  rules_version: string;
  no_strong_match: boolean;
  improve: Array<{ factor: string; change: string; option?: string | null; best_score: number }>;
  ml_used: boolean;
  excluded: Array<{ name: string; reason: string; blocking_factor: string }>;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return (await response.json()) as T;
}

export function recommend(payload: RecommendationRequest) {
  return request<RecommendationResponse>("/recommend", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function outlook(lat: number, lon: number, season: string) {
  return request<{ mm: number; band: "low" | "medium" | "high" } | null>(
    `/outlook?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&season=${encodeURIComponent(season)}`,
  );
}

export async function transcribe(
  audio: Blob,
  lang: string,
  expected_field: string,
  signal?: AbortSignal,
) {
  const form = new FormData();
  form.append("audio", audio, "voice.webm");
  form.append("lang", lang);
  form.append("expected_field", expected_field);
  const response = await fetch(`${API_URL}/voice/transcribe`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return (await response.json()) as {
    transcript: string;
    matched: { field: string; value: string } | null;
    provider: string;
  };
}

export async function speak(text: string, lang: string) {
  const form = new FormData();
  form.append("text", text);
  form.append("lang", lang);
  const response = await fetch(`${API_URL}/voice/speak`, {
    method: "POST",
    body: form,
  });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  if (!response.headers.get("content-type")?.startsWith("audio/")) {
    throw new Error("Browser speech fallback required");
  }
  return response.blob();
}

export async function parseSoilCard(image: Blob) {
  const form = new FormData();
  form.append("image", image, "soil-card.jpg");
  const response = await fetch(`${API_URL}/soil-card/parse`, { method: "POST", body: form });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return (await response.json()) as {
    n?: number;
    p?: number;
    k?: number;
    ph?: number;
    confidence?: unknown;
    fallback?: string;
  };
}

export async function submitFeedback(payload: {
  anon_id: string;
  crop_id: string;
  outcome: "great" | "okay" | "bad";
  district?: string;
}) {
  if (navigator.onLine !== false) {
    try {
      return await request<{ saved: boolean; queued?: boolean }>("/feedback", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch {
      /* Persist for reconnect below. */
    }
  }
  await queueFeedback(payload);
  void flushOfflineQueue().catch(() => undefined);
  return { saved: false, queued: true };
}
