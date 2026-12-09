import en from "../i18n/en.json";
import hi from "../i18n/hi.json";
import kn from "../i18n/kn.json";
import ta from "../i18n/ta.json";
import te from "../i18n/te.json";
import { useEffect, useRef, useState } from "react";
import type { RecommendationResponse } from "../api/client";
import {
  cropLabel,
  rerank,
  scenarioOptions,
  type CheckIn,
  type FieldAnswers,
  type SeasonRecord,
} from "./farmer";

const catalogs: Record<string, typeof en> = { en, hi, kn, ta, te };
const catalog = (locale: string) => catalogs[locale.split("-")[0]] ?? en;
const option = (locale: string, value: string) => {
  const labels = catalog(locale).fieldForm.options;
  return labels[value as keyof typeof labels] ?? value;
};

export function OtherCrops({
  excluded,
  locale = "en-IN",
}: {
  locale?: string;
  excluded: RecommendationResponse["excluded"];
}) {
  const t = catalog(locale).farmerTools;
  return (
    <details
      className="py-3"
      lang={locale}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <summary className="compare-button">
        {t.others} ({excluded.length})
      </summary>
      {excluded.length ? (
        <ul>
          {excluded.map((crop, index) => (
            <li key={`${crop.name}-${index}`} className="py-3">
              <strong>{crop.name}</strong>
              <p>{crop.reason}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t.empty}</p>
      )}
    </details>
  );
}

export function WhatIf({ answers, locale }: { answers: FieldAnswers; locale: string }) {
  const copy = catalog(locale);
  const t = copy.farmerTools;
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
      lang={locale}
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
        {t.preview}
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
          <h2 id="what-if-title">{t.title}</h2>
          <button
            type="button"
            autoFocus
            onClick={() => setOpen(false)}
            aria-label={copy.copy.close}
          >
            {copy.copy.close}
          </button>
        </div>
        <div className="grid gap-4 py-4">
          {(["soil", "season", "rain", "water"] as const).map((key, index) => (
            <fieldset key={key}>
              <legend>{copy.fieldForm.fields[index]}</legend>
              <div className="scenario-chips">
                {scenarioOptions[key].map((value) => (
                  <button
                    type="button"
                    key={option(locale, value)}
                    aria-pressed={draft[key] === value}
                    onClick={() => setDraft({ ...draft, [key]: value })}
                  >
                    {option(locale, value)}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <p>{t.provisional}</p>
        <div aria-live="polite" aria-atomic="true">
          <h3>{t.ranking}</h3>
          {ranked.length > 0 &&
            ranked.every((item, index) => item.crop.id === baseline[index]?.crop.id) && (
              <p>{t.unchanged}</p>
            )}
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
                      {Math.round(score)}/100 ·{" "}
                      {previous < 0 ? t.newRank : t.prior.replace("{rank}", String(previous + 1))}
                    </p>
                    <small>
                      {t.source}: {crop.source}
                    </small>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p>{t.complete}</p>
          )}
        </div>
        <button className="compare-button" type="button" onClick={() => setDraft({ ...answers })}>
          {t.reset}
        </button>
      </dialog>
    </div>
  );
}

export function SeasonMemory({
  record,
  checkIn,
  locale = "en-IN",
}: {
  record?: SeasonRecord;
  checkIn?: CheckIn;
  locale?: string;
}) {
  const t = catalog(locale).farmerTools;
  return (
    <details className="py-3" lang={locale}>
      <summary>{t.memory}</summary>
      {record ? (
        <div>
          <p>
            {record.crop} · {record.fit}
          </p>
          <p>
            {[record.answers.season, record.answers.soil, record.answers.rain, record.answers.water]
              .map((value) => option(locale, value))
              .join(" · ")}
          </p>
          <p>
            {t.saved}: {record.savedAt}
          </p>
          <p>
            {t.source}: {record.source}
          </p>
        </div>
      ) : (
        <p>{t.old}</p>
      )}
      {checkIn ? (
        <div>
          <p>
            {t.check}: {checkIn.answer} · {checkIn.date}
          </p>
          {checkIn.note && <p>{checkIn.note}</p>}
        </div>
      ) : (
        <p>{t.noCheck}</p>
      )}
      <p>{t.rotation}</p>
    </details>
  );
}
