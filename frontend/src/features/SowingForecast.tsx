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
  enabled = true,
}: {
  lat?: number;
  lon?: number;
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
      <section className="py-4" lang="en" aria-label="Seven-day precipitation forecast">
        <h3>7-day precipitation forecast</h3>
        <p role="status">
          {!online
            ? "Offline. The forecast will refresh when you reconnect."
            : status === "failed"
              ? "Weather data is unavailable for this location."
              : "Getting the forecast for your location..."}
        </p>
        {online && status === "failed" && (
          <button
            type="button"
            className="min-h-12 underline"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Retry forecast
          </button>
        )}
      </section>
    );
  return (
    <section className="py-4" lang="en" aria-label="Seven-day precipitation forecast">
      <h3>7-day precipitation forecast</h3>
      <p>Weather forecast only. This does not identify good sowing days.</p>
      <p>
        Rain-expected means forecast precipitation above 0 mm, including rain, showers or snow. Dry
        means 0 mm forecast.
      </p>
      <ul className="grid gap-2 py-3 sm:grid-cols-2">
        {result.data.days.map((day) => (
          <li key={day.date} className="tabular-nums">
            <time dateTime={day.date}>{day.date}</time>: {day.label} · {day.precipitation_mm} mm
          </li>
        ))}
      </ul>
      <p>
        Local dates: {result.data.timezone} · <a href={result.data.source}>Source: Open-Meteo</a>
      </p>
    </section>
  );
}
