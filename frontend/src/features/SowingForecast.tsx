import english from "../i18n/en.json";
import { useEffect, useState } from "react";

type Forecast = {
  days: { date: string; precipitation_mm: number; label: "rain-expected" | "dry" }[];
  timezone: string;
  source: string;
};

export async function loadForecast(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<Forecast | null> {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180 ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  )
    return null;
  try {
    const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
    const response = await fetch(`${base}/forecast?lat=${lat}&lon=${lon}`, { signal });
    if (!response.ok) return null;
    const data = await response.json();
    if (
      !data ||
      typeof data.timezone !== "string" ||
      data.source !== "https://open-meteo.com/" ||
      !Array.isArray(data.days) ||
      data.days.length !== 7 ||
      data.days.some(
        (day: Forecast["days"][number]) =>
          !day ||
          typeof day.date !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(day.date) ||
          typeof day.precipitation_mm !== "number" ||
          !Number.isFinite(day.precipitation_mm) ||
          day.precipitation_mm < 0 ||
          day.label !== (day.precipitation_mm > 0 ? "rain-expected" : "dry"),
      )
    )
      return null;
    return data;
  } catch {
    return null;
  }
}

export function SowingForecast({
  lat,
  lon,
  locale = "en-IN",
  labels = english.weather,
  enabled = true,
}: {
  lat?: number;
  lon?: number;
  locale?: string;
  labels?: typeof english.weather;
  enabled?: boolean;
}) {
  const [result, setResult] = useState<{ lat: number; lon: number; data: Forecast } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "failed">("loading");
  const [online, setOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine !== false,
  );
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    setResult(null);
    setStatus("loading");
    if (!enabled || !online || lat === undefined || lon === undefined) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 6000);
    void loadForecast(lat, lon, controller.signal).then((data) => {
      clearTimeout(timer);
      if (!active) return;
      if (data) setResult({ lat, lon, data });
      else setStatus("failed");
    });
    return () => {
      clearTimeout(timer);
      active = false;
      controller.abort();
    };
  }, [lat, lon, enabled, online, attempt]);
  if (!enabled || lat === undefined || lon === undefined) return null;
  if (!online || !result || result.lat !== lat || result.lon !== lon)
    return (
      <section className="py-4" lang={locale} aria-label={labels.title}>
        <h3>{labels.title}</h3>
        <p role="status">
          {!online ? labels.offline : status === "failed" ? labels.unavailable : labels.loading}
        </p>
        {online && status === "failed" && (
          <button
            type="button"
            className="min-h-12 underline"
            onClick={() => setAttempt((n) => n + 1)}
          >
            {labels.retry}
          </button>
        )}
      </section>
    );
  const date = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (
    <section className="py-4" lang={locale} aria-label={labels.title}>
      <h3>{labels.title}</h3>
      <p>
        {labels.total}:{" "}
        <strong>
          {number.format(result.data.days.reduce((sum, day) => sum + day.precipitation_mm, 0))} mm
        </strong>
      </p>
      <p>{labels.note}</p>
      <ul className="grid gap-2 py-3 sm:grid-cols-2">
        {result.data.days.map((day) => (
          <li key={day.date} className="tabular-nums">
            <time dateTime={day.date}>{date.format(new Date(day.date + "T00:00:00Z"))}</time>:{" "}
            {day.label === "dry" ? labels.dry : labels.wet} · {number.format(day.precipitation_mm)}{" "}
            mm
          </li>
        ))}
      </ul>
      <p>
        {result.data.timezone} · <a href={result.data.source}>Open-Meteo</a>
      </p>
    </section>
  );
}
