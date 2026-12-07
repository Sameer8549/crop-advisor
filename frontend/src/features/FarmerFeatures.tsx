import { useEffect, useRef, useState } from "react";
import type { RecommendationResponse } from "../api/client";
import {
  cropLabel,
  rerank,
  rankingChanges,
  scenarioOptions,
  type CheckIn,
  type FieldAnswers,
  type SeasonRecord,
} from "./farmer";

export function OtherCrops({ excluded }: { excluded: RecommendationResponse["excluded"] }) {
  return (
    <details
      className="py-3"
      lang="en"
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <summary className="compare-button">Other crops ({excluded.length})</summary>
      <p>Backend exclusion reasons · English fallback</p>
      {excluded.length ? (
        <ul>
          {excluded.map((crop, index) => (
            <li key={`${crop.name}-${index}`} className="py-3">
              <strong>{crop.name}</strong>
              <p>{crop.reason}</p>
              <small>Blocking factor: {crop.blocking_factor}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No exclusion reasons available for this result.</p>
      )}
    </details>
  );
}

export function WhatIf({ answers, locale }: { answers: FieldAnswers; locale: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(answers);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  const baseline = rerank(answers);
  const ranked = rerank(draft);
  return (
    <div
      className="py-3"
      lang="en"
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <button
        className="compare-button"
        type="button"
        onClick={() => {
          setDraft({ ...answers });
          setOpen(true);
        }}
      >
        What if my field answers change?
      </button>
      <dialog
        ref={dialog}
        className="bottom-sheet"
        aria-labelledby="what-if-title"
        onClose={() => setOpen(false)}
        style={{
          position: "fixed",
          inset: "auto 0 0",
          margin: "0 auto",
          maxHeight: "90dvh",
          overflowY: "auto",
          color: "var(--ink)",
        }}
      >
        <div className="sheet-heading">
          <h2 id="what-if-title">Try a different season scenario</h2>
          <button type="button" autoFocus onClick={() => setOpen(false)} aria-label="Close what-if">
            Close
          </button>
        </div>
        <p>Offline preview · English fallback. Your saved result and answers stay unchanged.</p>
        <div className="grid gap-4 py-4">
          {(["soil", "season", "rain", "water"] as const).map((key) => (
            <fieldset key={key}>
              <legend>
                {{ soil: "Soil", season: "Season", rain: "Rainfall", water: "Water source" }[key]}
              </legend>
              <div className="scenario-chips">
                {scenarioOptions[key].map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={draft[key] === value}
                    onClick={() => setDraft({ ...draft, [key]: value })}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <p>TODO-VERIFY: local rule scores and crop suitability require expert review.</p>
        <p>Source: bundled backend/app/data/crops.json; agronomy approval pending.</p>
        <div aria-live="polite" aria-atomic="true">
          <h3>Local ranking</h3>
          <p>{rankingChanges(answers, draft).join(". ") || "Ranking unchanged."}</p>
          {ranked.length ? (
            <ol>
              {ranked.map(({ crop, score }, index) => {
                const previous = baseline.findIndex((item) => item.crop.id === crop.id);
                return (
                  <li key={crop.id} className="py-3">
                    <strong>
                      {index + 1}. {cropLabel(crop.names, locale, crop.names.en)}
                    </strong>
                    <p>
                      TODO-VERIFY: {Math.round(score)}/100 local rule score ·{" "}
                      {previous < 0 ? "New to top 3" : `Previously #${previous + 1}`}
                    </p>
                    <small>Source: {crop.source}</small>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p>Complete the field questions to preview local rankings.</p>
          )}
        </div>
        <button className="compare-button" type="button" onClick={() => setDraft({ ...answers })}>
          Reset scenario
        </button>
      </dialog>
    </div>
  );
}

export function SeasonMemory({ record, checkIn }: { record?: SeasonRecord; checkIn?: CheckIn }) {
  return (
    <details className="py-3" lang="en">
      <summary>Season memory</summary>
      {record ? (
        <div>
          <p>
            {record.crop} · {record.fit}
          </p>
          <p>
            {record.answers.season} · {record.answers.soil} · {record.answers.rain} rain ·{" "}
            {record.answers.water}
          </p>
          <p>Saved: {record.savedAt}</p>
          <p>Source: {record.source}</p>
        </div>
      ) : (
        <p>Detailed season inputs were not saved with this older record.</p>
      )}
      {checkIn ? (
        <div>
          <p>
            Farmer check-in: {checkIn.answer} · {checkIn.date}
          </p>
          {checkIn.note && <p>{checkIn.note}</p>}
        </div>
      ) : (
        <p>No farmer check-in saved yet.</p>
      )}
      <p>
        TODO-VERIFY: rotation guidance awaits expert review. Source: no approved rotation source
        available.
      </p>
    </details>
  );
}
