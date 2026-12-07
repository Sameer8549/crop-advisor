import { afterEach, expect, it, vi } from "vitest";
import { speak } from "./client";

afterEach(() => vi.unstubAllGlobals());

it("sends speech text using the backend form contract", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    new Response(new Uint8Array([1]), {
      headers: { "content-type": "audio/wav" },
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const audio = await speak("Choose soil", "kn-IN");
  const form = fetcher.mock.calls[0][1].body as FormData;
  expect(form.get("text")).toBe("Choose soil");
  expect(form.get("lang")).toBe("kn-IN");
  expect(audio.size).toBe(1);
});

it("rejects browser fallback JSON instead of playing it as audio", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ fallback: "browser" })));
  await expect(speak("Choose soil", "kn-IN")).rejects.toThrow("Browser speech fallback required");
});
