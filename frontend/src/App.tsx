import { createContext, useContext } from "react";
import { liveSpeech } from "./api/liveSpeech";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { startOfflineQueue, clearOfflineData, queueFieldSync } from "./api/offlineQueue";
import { SowingForecast } from "./features/SowingForecast";
import { OtherCrops, WhatIf, SeasonMemory } from "./features/FarmerFeatures";
import { farmerFeatureFlags } from "./features/config";
import { seasonRecord, type SeasonRecord } from "./features/farmer";
import enI18n from "./i18n/en.json";
import hiI18n from "./i18n/hi.json";
import knI18n from "./i18n/kn.json";
import taI18n from "./i18n/ta.json";
import teI18n from "./i18n/te.json";
import languageCatalog from "./i18n/languages.json";
import {
  outlook,
  parseSoilCard,
  recommend,
  speak,
  submitFeedback,
  transcribe,
  type RecommendationResponse,
} from "./api/client";
import { offlineRecommend, type Soil, type Season, type Rain, type Water } from "./engine/rules";

type Screen =
  | "splash"
  | "language"
  | "location"
  | "home"
  | "questions"
  | "review"
  | "analysing"
  | "results"
  | "scan"
  | "soil-review"
  | "fields"
  | "check-in"
  | "how-it-works"
  | "settings"
  | "system-states";
type Locale = string;
type VoiceState = "idle" | "requesting" | "listening" | "processing" | "denied";
type IconName =
  | "sprout"
  | "mic"
  | "location"
  | "rain"
  | "scan"
  | "field"
  | "language"
  | "type"
  | "arrow"
  | "close"
  | "chevron"
  | "cloud"
  | "back"
  | "speaker"
  | "check"
  | "camera"
  | "edit"
  | "water"
  | "sun"
  | "save"
  | "share"
  | "phone"
  | "alert"
  | "calendar"
  | "clock"
  | "gear"
  | "trash"
  | "wifi"
  | "update"
  | "download"
  | "eye";

function speakText(text: string, locale: Locale, onEnd?: () => void) {
  if (!("speechSynthesis" in window)) {
    onEnd?.();
    return false;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale.includes("-") ? locale : `${locale}-IN`;
  utterance.rate = 0.92;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

const enumLabelMap: Record<string, string> = {
  "Black / Regur": "black",
  Red: "red",
  Alluvial: "alluvial",
  Sandy: "sandy",
  Laterite: "laterite",
  Clay: "clay",
  Kharif: "kharif",
  Rabi: "rabi",
  Zaid: "zaid",
  Low: "low",
  Medium: "medium",
  High: "high",
  "Rainfed only": "rainfed",
  Borewell: "borewell",
  Canal: "canal",
  "Tank or pond": "tank",
  "Drip or sprinkler": "drip",
};

function apiEnum(value: string) {
  return enumLabelMap[value] || value.toLowerCase();
}

function toCropResults(response: RecommendationResponse): CropResult[] {
  return response.results.map((item) => ({
    ...item,
    score: Math.max(1, Math.min(5, Math.round(item.score / 20))),
    local: Object.fromEntries(
      Object.entries(item.local).map(([key, value]) => [
        key.includes("-") ? key.split("-")[0] : key,
        value,
      ]),
    ),
    facts: item.facts.map((fact) => ({
      ...fact,
      icon: fact.icon === "soil" ? "field" : fact.icon,
    })),
  }));
}

const i18n = {
  "en-IN": enI18n,
  "kn-IN": knI18n,
  "hi-IN": hiI18n,
  "ta-IN": taI18n,
  "te-IN": teI18n,
} as const;
const fallbackLocale = "en-IN";
const copy = new Proxy(i18n, {
  get(target, locale: string) {
    return (target as Record<string, typeof enI18n>)[locale]?.copy ?? target[fallbackLocale].copy;
  },
}) as unknown as Record<string, (typeof enI18n)["copy"]>;
const supportedLocales = new Set(["en-IN", "kn-IN", "hi-IN", "te-IN", "ta-IN"]);
const languages = languageCatalog
  .filter(({ code }) => supportedLocales.has(code))
  .map((language, index) => ({
    label: language.name_native,
    name: language.name_en,
    locale: language.code,
    color: ["lime", "soil-red", "marigold", "cyan", "bougainvillea", "paddy", "indigo"][index % 7],
    contrast: (index % 3 === 1 ? "ink" : "white") as "ink" | "white",
    reviewed: language.reviewed,
  }));

const ScreenLocale = createContext<Locale>("en-IN");
function useScreenCopy() {
  const locale = useContext(ScreenLocale);
  return i18n[locale as keyof typeof i18n] ?? enI18n;
}

function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const attrs = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  const paths: Record<IconName, ReactNode> = {
    sprout: (
      <>
        <path d="M12 21v-9" />
        <path d="M12 14c-5.2 0-7.2-2.8-7.2-7.2C9.3 6.8 12 8.9 12 14Z" />
        <path d="M12 11c0-4.6 2.5-7 7.5-7 0 4.5-2.2 7-7.5 7Z" />
        <path d="M6 21h12" />
      </>
    ),
    mic: (
      <>
        <rect x="8.2" y="3" width="7.6" height="12" rx="3.8" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7" />
      </>
    ),
    location: (
      <>
        <path d="M20 10c0 5.5-8 11-8 11S4 15.5 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    rain: (
      <>
        <path d="M6 16.5h11.4a3.7 3.7 0 0 0 .2-7.4A5.6 5.6 0 0 0 7.1 8 4.3 4.3 0 0 0 6 16.5Z" />
        <path d="m8 19-1 2M13 19l-1 2M18 19l-1 2" />
      </>
    ),
    scan: (
      <>
        <path d="M8 3H4a1 1 0 0 0-1 1v4M16 3h4a1 1 0 0 1 1 1v4M8 21H4a1 1 0 0 1-1-1v-4M16 21h4a1 1 0 0 0 1-1v-4" />
        <path d="M7 12h10M12 7v10" />
      </>
    ),
    field: (
      <>
        <path d="M3 8c3.2-2.2 5.5 2 8.8-.3C15 5.4 17.9 8.9 21 7" />
        <path d="M3 13c3.2-2.2 5.5 2 8.8-.3C15 10.4 17.9 13.9 21 12" />
        <path d="M3 18c3.2-2.2 5.5 2 8.8-.3C15 15.4 17.9 18.9 21 17" />
      </>
    ),
    language: (
      <>
        <path d="M4 5h10M9 3v2M6 5c.5 4 3.2 7.2 7 8.5M12 5c-.6 3.7-3.2 7-7 9" />
        <path d="m14 20 3.2-8 3.2 8M15.2 17h4" />
      </>
    ),
    type: (
      <>
        <path d="M4 7V4h12v3M10 4v16M7 20h6" />
        <path d="M16 11h5M18.5 11v9M17 20h3" />
      </>
    ),
    arrow: <path d="M5 12h14M14 7l5 5-5 5" />,
    close: <path d="m5 5 14 14M19 5 5 19" />,
    chevron: <path d="m9 6 6 6-6 6" />,
    cloud: (
      <>
        <path d="M5.5 16.5h12a3.5 3.5 0 0 0 0-7 5.7 5.7 0 0 0-10.8-1A4.1 4.1 0 0 0 5.5 16.5Z" />
        <path d="m8 19-1 2M13 19l-1 2M18 19l-1 2" />
      </>
    ),
    back: <path d="m15 5-7 7 7 7M8 12h12" />,
    speaker: (
      <>
        <path d="M5 9H2.8v6H5l5 4V5L5 9Z" />
        <path d="M14 9a4.2 4.2 0 0 1 0 6M17 6a8 8 0 0 1 0 12" />
      </>
    ),
    check: <path d="m5 12.5 4.2 4.2L19 7" />,
    camera: (
      <>
        <path d="M4 7h3l1.5-2h7L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
        <circle cx="12" cy="13" r="4" />
      </>
    ),
    edit: (
      <>
        <path d="m4 20 4.5-1 10-10-3.5-3.5-10 10L4 20Z" />
        <path d="m13.5 7 3.5 3.5" />
      </>
    ),
    water: (
      <>
        <path d="M12 2.8S5.8 10 5.8 15.2a6.2 6.2 0 0 0 12.4 0C18.2 10 12 2.8 12 2.8Z" />
        <path d="M9 16.2c.5 1.5 1.5 2.2 3 2.3" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
      </>
    ),
    save: (
      <>
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
        <path d="M9 8h6" />
      </>
    ),
    share: (
      <>
        <circle cx="18" cy="5" r="2.5" />
        <circle cx="6" cy="12" r="2.5" />
        <circle cx="18" cy="19" r="2.5" />
        <path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" />
      </>
    ),
    phone: (
      <>
        <path d="M5 3h4l2 5-2.5 1.8a16 16 0 0 0 5.7 5.7L16 13l5 2v4c0 1.1-.9 2-2 2C10.2 20.5 3.5 13.8 3 5c0-1.1.9-2 2-2Z" />
      </>
    ),
    alert: (
      <>
        <path d="M12 3 2.7 20h18.6L12 3Z" />
        <path d="M12 9v5M12 17.2v.1" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4M17 3v4M3 10h18M8 14h3M14 14h2M8 17h2" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    gear: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6" />
      </>
    ),
    wifi: (
      <>
        <path d="M3 9a14 14 0 0 1 18 0M6.5 12.5a9 9 0 0 1 11 0M10 16a4 4 0 0 1 4 0" />
        <circle cx="12" cy="19.5" r=".8" fill="currentColor" stroke="none" />
      </>
    ),
    update: (
      <>
        <path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12M7 10l5 5 5-5M4 21h16" />
      </>
    ),
    eye: (
      <>
        <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
  };
  return <svg {...attrs}>{paths[name]}</svg>;
}

function BrandMark({ size = 48 }: { size?: number }) {
  return (
    <svg
      aria-label="Crop Advisor"
      role="img"
      className="brand-mark-svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#143d2a" />
      <circle cx="44" cy="20" r="6" fill="#ffcd69" />
      <path
        d="M12 39c13-9 26-8 40-1M12 49c13-9 26-8 40-1M23 54c10-5 20-5 29-2"
        fill="none"
        stroke="#e0f194"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M17 19c11 0 18 5 18 13-11 0-18-5-18-13Z" fill="#e0f194" />
    </svg>
  );
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className={`logo ${light ? "logo-light" : ""}`}>
      <BrandMark size={44} />
      <strong>Crop Advisor</strong>
    </div>
  );
}

function PrimaryButton({
  children,
  icon = "arrow",
  onClick,
  extraClass = "",
  disabled = false,
}: {
  children: ReactNode;
  icon?: IconName;
  onClick: () => void;
  extraClass?: string;
  disabled?: boolean;
}) {
  return (
    <button
      className={`primary-button ${extraClass}`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span>{children}</span>
      <Icon name={icon} size={28} />
    </button>
  );
}

function VoiceButton({
  listening,
  label,
  onClick,
}: {
  listening: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={listening}
      className={`voice-fab ${listening ? "is-listening" : ""}`}
      onClick={onClick}
      type="button"
    >
      <Icon name="mic" size={28} />
      <span>{label}</span>
    </button>
  );
}

function Splash() {
  const strings = useScreenCopy();
  return (
    <section className="splash screen" aria-label="Crop Advisor">
      <div className="splash-pattern" />
      <div className="splash-logo">
        <BrandMark size={122} />
        <h1>Crop Advisor</h1>
        <p>{strings.screenCopy.slogan}</p>
      </div>
      <div className="growing-seedling">
        <Icon name="sprout" size={46} />
      </div>
    </section>
  );
}

function LanguagePicker({
  locale,
  onChoose,
}: {
  locale: Locale;
  onChoose: (locale: Locale, label: string, color: string) => void;
}) {
  const t = copy[locale];
  return (
    <section className="language-screen screen">
      <header className="simple-header">
        <Logo />
      </header>
      <div className="screen-copy">
        <span className="step-mark">
          <Icon name="language" size={20} />
        </span>
        <h1>{t.chooseLanguage}</h1>
        <p>{t.chooseLanguageHint}</p>
      </div>
      <div className="language-grid">
        {languages.map((language) => (
          <button
            className={`language-tile ${language.color} text-${language.contrast}`}
            key={language.label}
            onClick={() => onChoose(language.locale, language.label, language.color)}
            type="button"
          >
            <strong>{language.label}</strong>
            <span>{language.name}</span>
            <Icon name="arrow" size={22} />
          </button>
        ))}
      </div>
    </section>
  );
}

function LocationScreen({
  locale,
  onContinue,
  onLocation,
}: {
  locale: Locale;
  onContinue: (label: string, manual?: boolean) => void;
  onLocation: (lat: number, lon: number) => void;
}) {
  const strings = useScreenCopy();
  const t = copy[locale];
  const [sheetOpen, setSheetOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const [place, setPlace] = useState({ state: "", district: "", village: "" });
  const [locationError, setLocationError] = useState("");
  const useManual = () => {
    setFinding(false);
    setLocationError("Location unavailable. Enter your field location or continue without GPS.");
    setSheetOpen(true);
  };

  const useLocation = () => {
    setFinding(true);
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          onLocation(position.coords.latitude, position.coords.longitude);
          onContinue("GPS location");
        },
        useManual,
        { timeout: 8000, maximumAge: 60000 },
      );
    } else {
      useManual();
    }
  };

  return (
    <section className="location-screen screen">
      <header className="simple-header">
        <Logo />
        <span className="location-step">2 / 2</span>
      </header>
      <div className="location-visual">
        <span className="map-ring ring-one" />
        <span className="map-ring ring-two" />
        <span className="map-pin">
          <Icon name="location" size={56} />
        </span>
      </div>
      <div className="location-content">
        <h1>{t.locationTitle}</h1>
        <p className="privacy-line">
          <Icon name="cloud" size={21} />
          {t.locationHint}
        </p>
        <PrimaryButton icon="location" onClick={useLocation} extraClass="location-button">
          {finding ? t.finding : t.useLocation}
        </PrimaryButton>
        <button className="manual-button" onClick={() => setSheetOpen(true)} type="button">
          {t.enterManually} <Icon name="chevron" size={20} />
        </button>
      </div>

      {sheetOpen && (
        <div className="sheet-backdrop" role="presentation">
          <div
            aria-modal="true"
            aria-label={strings.screenCopy.locationDetails}
            className="bottom-sheet"
            role="dialog"
          >
            <span className="drag-handle" />
            <div className="sheet-heading">
              <div>
                <span className="sheet-icon">
                  <Icon name="location" size={26} />
                </span>
                <h2>{t.manualTitle}</h2>
              </div>
              <button aria-label={t.close} onClick={() => setSheetOpen(false)} type="button">
                <Icon name="close" />
              </button>
            </div>
            <div className="picker-list">
              {locationError && <p role="status">{locationError}</p>}
              {(["state", "district", "village"] as const).map((key) => (
                <label className="manual-place" key={key}>
                  <span>{t[key]}</span>
                  <input
                    maxLength={80}
                    value={place[key]}
                    onChange={(event) => setPlace({ ...place, [key]: event.target.value })}
                  />
                </label>
              ))}
            </div>
            <PrimaryButton
              onClick={() =>
                onContinue(
                  Object.values(place)
                    .reverse()
                    .map((part) => part.trim())
                    .filter(Boolean)
                    .join(", ") || "Location not set",
                  true,
                )
              }
            >
              {t.saveLocation}
            </PrimaryButton>
          </div>
        </div>
      )}
    </section>
  );
}

type Answers = {
  soil: string;
  season: string;
  rain: string;
  water: string;
};

const questionCopy = new Proxy(i18n, {
  get(target, locale: string) {
    return (
      (target as Record<string, typeof enI18n>)[locale]?.questions ??
      target[fallbackLocale].questions
    );
  },
}) as unknown as Record<string, (typeof enI18n)["questions"]>;

function fieldForm(locale: Locale) {
  return (i18n[locale as keyof typeof i18n] ?? enI18n).fieldForm;
}

function optionText(locale: Locale, value: string) {
  const options = fieldForm(locale).options;
  return options[value as keyof typeof options] ?? value;
}

const questionOptions = [
  [
    { label: "Black / Regur", detail: "ಕಪ್ಪು ಮಣ್ಣು", value: "Black / Regur", tone: "soil-black" },
    { label: "Red", detail: "ಕೆಂಪು ಮಣ್ಣು", value: "Red", tone: "soil-red" },
    { label: "Alluvial", detail: "ಮೆಕ್ಕಲು ಮಣ್ಣು", value: "Alluvial", tone: "soil-alluvial" },
    { label: "Sandy", detail: "ಮರಳು ಮಣ್ಣು", value: "Sandy", tone: "soil-sandy" },
    { label: "Laterite", detail: "ಜಂಬಿಟ್ಟಿಗೆ", value: "Laterite", tone: "soil-laterite" },
    { label: "Clay", detail: "ಜೇಡಿ ಮಣ್ಣು", value: "Clay", tone: "soil-clay" },
  ],
  [
    { label: "Kharif", detail: "June – October", value: "Kharif", tone: "indigo" },
    { label: "Rabi", detail: "November – March", value: "Rabi", tone: "marigold" },
    { label: "Zaid", detail: "March – June", value: "Zaid", tone: "bougainvillea" },
  ],
  [
    { label: "Low", detail: "Below 400 mm", value: "Low", tone: "soil-sandy" },
    { label: "Medium", detail: "400 – 800 mm", value: "Medium", tone: "cyan" },
    { label: "High", detail: "Above 800 mm", value: "High", tone: "indigo" },
  ],
  [
    { label: "Rainfed only", detail: "No irrigation", value: "Rainfed only", tone: "indigo" },
    { label: "Borewell", detail: "Groundwater", value: "Borewell", tone: "cyan" },
    { label: "Canal", detail: "Flow irrigation", value: "Canal", tone: "cyan" },
    { label: "Tank or pond", detail: "Stored water", value: "Tank or pond", tone: "cyan" },
    {
      label: "Drip or sprinkler",
      detail: "Efficient irrigation",
      value: "Drip or sprinkler",
      tone: "paddy",
    },
  ],
];

function ProgressFurrow({ step, locale }: { step: number; locale: Locale }) {
  return (
    <div className="question-progress">
      <div className="progress-label">
        <strong>
          {fieldForm(locale).question} {step + 1} / 4
        </strong>
        <span>{Math.round(((step + 1) / 4) * 100)}%</span>
      </div>
      <div className="progress-furrow">
        {[0, 1, 2, 3].map((item) => (
          <span className={item <= step ? "is-grown" : ""} key={item}>
            <Icon name="sprout" size={18} />
          </span>
        ))}
      </div>
    </div>
  );
}

function FieldArt({ step, answer }: { step: number; answer: string }) {
  return (
    <div className={`question-art art-${step} answer-${answer.toLowerCase().replace(/ /g, "-")}`}>
      {step === 0 && (
        <div className="soil-pour">
          {Array.from({ length: 18 }).map((_, index) => (
            <i key={index} />
          ))}
        </div>
      )}
      {step === 1 && (
        <>
          <span className="season-sun">
            <Icon name={answer === "Kharif" ? "cloud" : "sun"} size={62} />
          </span>
          {answer === "Kharif" && <div className="sky-rain" />}
        </>
      )}
      {step === 2 && (
        <div className={`rainfall rain-${answer.toLowerCase()}`}>
          {Array.from({ length: answer === "High" ? 30 : answer === "Low" ? 8 : 18 }).map(
            (_, index) => (
              <i key={index} />
            ),
          )}
        </div>
      )}
      {step === 3 && (
        <div className="water-scene">
          <Icon name="water" size={74} />
          <span />
          <span />
          <span />
        </div>
      )}
      <div className="field-furrows">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function SoilTestSheet({ locale, onClose }: { locale: Locale; onClose: () => void }) {
  const labels = (i18n[locale as keyof typeof i18n] ?? enI18n).soilHelp;
  return (
    <div className="sheet-backdrop soil-test-backdrop">
      <div
        aria-modal="true"
        aria-label={labels.dialog}
        className="bottom-sheet soil-test-sheet"
        role="dialog"
      >
        <span className="drag-handle" />
        <div className="sheet-heading">
          <div>
            <span className="sheet-icon">
              <Icon name="field" size={26} />
            </span>
            <h2>{labels.title}</h2>
          </div>
          <button aria-label={copy[locale].close} onClick={onClose} type="button">
            <Icon name="close" />
          </button>
        </div>
        <div className="soil-test-steps">
          <article>
            <span className="test-number">1</span>
            <div className="test-art colour-test">
              <i />
              <i />
              <i />
            </div>
            <div>
              <strong>{labels.colour}</strong>
              <p>{labels.colourDetail}</p>
            </div>
          </article>
          <article>
            <span className="test-number">2</span>
            <div className="test-art squeeze-test">
              <span />
            </div>
            <div>
              <strong>{labels.squeeze}</strong>
              <p>{labels.squeezeDetail}</p>
            </div>
          </article>
          <article>
            <span className="test-number">3</span>
            <div className="test-art ribbon-test">
              <span />
            </div>
            <div>
              <strong>{labels.ribbon}</strong>
              <p>{labels.ribbonDetail}</p>
            </div>
          </article>
        </div>
        <PrimaryButton onClick={onClose}>{labels.choose}</PrimaryButton>
      </div>
    </div>
  );
}

function QuestionFlow({
  rainFromOutlook,
  onRainChoice,
  locale,
  answers,
  setAnswers,
  startStep,
  onBack,
  onReview,
  onSpeak,
}: {
  locale: Locale;
  answers: Answers;
  rainFromOutlook: boolean;
  onRainChoice: () => void;
  setAnswers: (answers: Answers) => void;
  startStep: number;
  onBack: () => void;
  onReview: () => void;
  onSpeak: (text: string, locale: string, onEnd: () => void) => void;
}) {
  const [step, setStep] = useState(startStep);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [speaking, setSpeaking] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [soilHelp, setSoilHelp] = useState(false);
  const [morphKey, setMorphKey] = useState(0);
  const q = questionCopy[locale];
  const keys: Array<keyof Answers> = ["soil", "season", "rain", "water"];
  const key = keys[step];
  const selected = answers[key];

  const choose = (value: string) => {
    if (key === "rain") onRainChoice();
    setAnswers({ ...answers, [key]: value });
    setMorphKey((current) => current + 1);
  };

  const capture = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  useEffect(() => {
    setVoiceState("idle");
    return () => {
      capture.current?.abort();
      capture.current = null;
    };
  }, [key, locale]);

  const startVoice = async () => {
    if (capture.current) {
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      return;
    }
    const controller = new AbortController();
    capture.current = controller;
    let realtime: ReturnType<typeof liveSpeech> | undefined;
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    setVoiceState("requesting");
    setTranscript("");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (controller.signal.aborted) return;
      try {
        realtime = liveSpeech(stream, locale, key, (text) => {
          if (!controller.signal.aborted) setTranscript(text);
        });
      } catch {
        /* REST capture remains available. */
      }
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const audio = await new Promise<Blob>((resolve, reject) => {
        const chunks: Blob[] = [];
        recorder.ondataavailable = (event) => chunks.push(event.data);
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
        recorder.onerror = () => reject(new Error("Recording failed"));
        const stop = () => {
          if (recorder.state === "recording") recorder.stop();
        };
        controller.signal.addEventListener("abort", stop, { once: true });
        recorder.start();
        setVoiceState("listening");
        timer = window.setTimeout(stop, 14000);
      });
      stream.getTracks().forEach((track) => track.stop());
      if (controller.signal.aborted) return;
      setVoiceState("processing");
      const result =
        (await realtime?.finish()) ?? (await transcribe(audio, locale, key, controller.signal));
      if (controller.signal.aborted) return;
      setTranscript(result.transcript || "");
      if (result.matched?.field === key)
        choose(
          Object.keys(enumLabelMap).find((label) => apiEnum(label) === result.matched?.value) ||
            result.matched.value,
        );
      setVoiceState("idle");
    } catch {
      if (!controller.signal.aborted) setVoiceState("denied");
    } finally {
      realtime?.close();
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      if (capture.current === controller) {
        recorderRef.current = null;
        capture.current = null;
      }
    }
  };

  const next = () => {
    if (step === 3) onReview();
    else {
      setStep(step + 1);
      setTranscript("");
      setVoiceState("idle");
    }
  };

  const back = () => {
    if (step === 0) onBack();
    else setStep(step - 1);
  };

  const fieldTone =
    step === 0
      ? selected
          .toLowerCase()
          .replace(/[^a-z]+/g, "-")
          .replace(/^-|-$/g, "")
      : step === 1
        ? selected.toLowerCase()
        : step === 2
          ? selected.toLowerCase()
          : "water";

  return (
    <section className={`question-screen screen field-tone-${fieldTone}`}>
      <div className="question-field">
        <span className="field-reveal" key={morphKey} />
        <header className="question-topbar">
          <button aria-label={q.back} onClick={back} type="button">
            <Icon name="back" />
          </button>
          <div>
            <button
              aria-label={q.speak}
              className={speaking ? "is-speaking" : ""}
              onClick={() => {
                setSpeaking(true);
                onSpeak(q.questions[step], locale, () => setSpeaking(false));
              }}
              type="button"
            >
              <Icon name="speaker" />
            </button>
            <button
              disabled={voiceState === "requesting" || voiceState === "processing"}
              aria-pressed={voiceState === "listening"}
              aria-label={q.voice}
              className={voiceState === "listening" ? "is-listening" : ""}
              onClick={startVoice}
              type="button"
            >
              <Icon name="mic" />
            </button>
          </div>
        </header>
        <div className="question-field-label">
          <span>{fieldForm(locale).fields[step]}</span>
          <strong>{selected ? optionText(locale, selected) : fieldForm(locale).choose}</strong>
        </div>
        <FieldArt answer={selected || "none"} step={step} />
        {transcript && <div className="transcript-pill">“{transcript}”</div>}
        {voiceState === "listening" && <div className="listening-pill">{q.listening}</div>}
      </div>

      <div className="answer-sheet">
        <ProgressFurrow step={step} locale={locale} />
        <h1>{q.questions[step]}</h1>
        {step === 2 && rainFromOutlook && (
          <p className="forecast-note">{fieldForm(locale).historical}</p>
        )}
        {voiceState === "denied" && (
          <div className="mic-denied">
            <Icon name="mic" size={18} />
            {q.denied}
          </div>
        )}
        <div className={`question-options options-${step}`}>
          {questionOptions[step].map((option) => (
            <button
              aria-pressed={selected === option.value}
              className={`question-option ${option.tone} ${selected === option.value ? "is-selected" : ""}`}
              key={option.value}
              onClick={() => choose(option.value)}
              type="button"
            >
              <span className="option-swatch">
                {step === 0 ? (
                  <i />
                ) : (
                  <Icon name={step === 3 ? "water" : step === 2 ? "rain" : "sprout"} size={24} />
                )}
              </span>
              <span>
                <strong>{optionText(locale, option.value)}</strong>
                {locale === "en-IN" ? (
                  <small>{option.detail}</small>
                ) : step === 2 ? (
                  <small>
                    {["< 400 mm", "400–800 mm", "> 800 mm"][questionOptions[step].indexOf(option)]}
                  </small>
                ) : null}
              </span>
              {selected === option.value && (
                <b>
                  <Icon name="check" size={16} />
                </b>
              )}
            </button>
          ))}
        </div>
        {step === 0 && (
          <button className="not-sure-button" onClick={() => setSoilHelp(true)} type="button">
            {(i18n[locale as keyof typeof i18n] ?? enI18n).soilHelp.prompt}{" "}
            <Icon name="chevron" size={18} />
          </button>
        )}
        <div className="question-primary">
          <PrimaryButton
            disabled={!selected}
            onClick={next}
            extraClass={!selected ? "is-disabled" : ""}
          >
            {step === 3 ? q.review : q.continue}
          </PrimaryButton>
        </div>
      </div>
      {soilHelp && <SoilTestSheet locale={locale} onClose={() => setSoilHelp(false)} />}
    </section>
  );
}

function ScanFlow({
  locale,
  onBack,
  onCaptured,
  onManual,
  onImage,
}: {
  locale: Locale;
  onBack: () => void;
  onCaptured: () => void;
  onManual: () => void;
  onImage: (image: Blob) => Promise<void>;
}) {
  const c = (i18n[locale as keyof typeof i18n] ?? enI18n).card;
  const [capturing, setCapturing] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  const capture = async () => {
    setCapturing(true);
    try {
      setCameraError("");
      if (!cameraReady) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!active.current || !video.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        video.current.srcObject = stream;
        await video.current.play();
        setCameraReady(true);
        return;
      }
      const frame = video.current;
      if (!frame?.videoWidth || !frame.videoHeight) throw new Error("Camera frame unavailable");
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(frame.videoWidth, frame.videoHeight));
      canvas.width = Math.round(frame.videoWidth * scale);
      canvas.height = Math.round(frame.videoHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Camera capture unavailable");
      context.drawImage(frame, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.8),
      );
      if (!blob) throw new Error("Camera encoding failed");
      streamRef.current?.getTracks().forEach((track) => track.stop());
      setCameraReady(false);
      await onImage(blob);
      if (active.current) onCaptured();
    } catch {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      setCameraReady(false);
      setCameraError(c.error);
    } finally {
      setCapturing(false);
    }
  };
  return (
    <section className="scan-screen screen">
      <header className="scan-topbar">
        <button aria-label={questionCopy[locale].back} onClick={onBack} type="button">
          <Icon name="back" />
        </button>
        <strong>{copy[locale].scanCard}</strong>
        <span />
      </header>
      <div className="camera-stage">
        <div className={`camera-frame ${capturing ? "is-capturing" : ""}`}>
          <i />
          <i />
          <i />
          <i />
          <video ref={video} muted playsInline hidden={!cameraReady} className="live-card-camera" />
          {!cameraReady && <Icon name="camera" size={56} />}
        </div>
        <p>{c.frame}</p>
      </div>
      <div className="scan-actions">
        {cameraError && <p role="status">{cameraError}</p>}
        <PrimaryButton icon="camera" onClick={capture} disabled={capturing}>
          {capturing ? c.working : cameraReady ? c.take : c.open}
        </PrimaryButton>
        <input
          ref={picker}
          hidden
          type="file"
          accept="image/jpeg,image/png"
          onChange={async (event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!file) return;
            setCapturing(true);
            try {
              await onImage(file);
              if (active.current) onCaptured();
            } catch {
              if (active.current) setCameraError(c.error);
            } finally {
              if (active.current) setCapturing(false);
            }
          }}
        />
        <button type="button" disabled={capturing} onClick={() => picker.current?.click()}>
          {c.upload}
        </button>
        <button disabled={capturing} onClick={onManual} type="button">
          {c.manual}
        </button>
      </div>
    </section>
  );
}

type SoilValues = { n: number; p: number; k: number; ph: number };

function SoilCardReview({
  locale,
  onBack,
  onDone,
  initialValues,
}: {
  locale: Locale;
  onBack: () => void;
  onDone: (values?: SoilValues) => void;
  initialValues?: Partial<SoilValues>;
}) {
  const c = (i18n[locale as keyof typeof i18n] ?? enI18n).card;
  const [values, setValues] = useState({
    pH: String(initialValues?.ph ?? ""),
    N: String(initialValues?.n ?? ""),
    P: String(initialValues?.p ?? ""),
    K: String(initialValues?.k ?? ""),
  });
  const [error, setError] = useState("");
  const confirm = () => {
    const readings = Object.values(values);
    if (readings.every((value) => !value.trim())) return onDone();
    const [ph, n, p, k] = readings.map(Number);
    if (
      readings.some((value) => !value.trim()) ||
      [ph, n, p, k].some((value) => !Number.isFinite(value) || value < 0) ||
      ph < 3 ||
      ph > 10
    ) {
      setError(c.invalid);
      return;
    }
    onDone({ n, p, k, ph });
  };
  return (
    <section className="soil-review-screen screen">
      <header className="scan-topbar">
        <button aria-label={questionCopy[locale].back} onClick={onBack} type="button">
          <Icon name="back" />
        </button>
        <strong>{c.check}</strong>
        <span />
      </header>
      <div className="soil-review-copy">
        <span className="review-icon">
          <Icon name="check" />
        </span>
        <h1>{c.title}</h1>
        <p>{c.note}</p>
      </div>
      <div className="nutrient-grid">
        {(Object.keys(values) as Array<keyof typeof values>).map((item) => (
          <label key={item}>
            <span>{item === "pH" ? "Soil pH" : item}</span>
            <input
              aria-label={item}
              inputMode="decimal"
              onChange={(event) => setValues({ ...values, [item]: event.target.value })}
              value={values[item]}
            />
            <small>{item === "pH" ? c.acid : "kg/ha"}</small>
          </label>
        ))}
      </div>
      <div className="soil-review-action">
        {error && <p role="alert">{error}</p>}
        <PrimaryButton onClick={confirm}>{c.confirm}</PrimaryButton>
      </div>
    </section>
  );
}

function AnswerReview({
  locale,
  answers,
  onBack,
  onEdit,
  onSubmit,
}: {
  locale: Locale;
  answers: Answers;
  onBack: () => void;
  onEdit: (step: number) => void;
  onSubmit: () => void;
}) {
  const rows = [
    ["Soil", answers.soil, "soil-red", "field" as IconName],
    ["Season", answers.season, "indigo", "sprout" as IconName],
    ["Rainfall", answers.rain, "cyan", "rain" as IconName],
    ["Water", answers.water, "paddy", "water" as IconName],
  ];
  return (
    <section className="answer-review-screen screen">
      <header className="review-header">
        <button aria-label={questionCopy[locale].back} onClick={onBack} type="button">
          <Icon name="back" />
        </button>
        <span>{fieldForm(locale).ready}</span>
      </header>
      <div className="review-copy">
        <h1>{fieldForm(locale).title}</h1>
        <p>{fieldForm(locale).edit}</p>
      </div>
      <div className="answer-stack">
        {rows.map(([label, value, tone, icon], index) => (
          <button className={tone} key={label} onClick={() => onEdit(index)} type="button">
            <span>
              <Icon name={icon as IconName} size={27} />
            </span>
            <span>
              <small>{fieldForm(locale).fields[index]}</small>
              <strong>{optionText(locale, value)}</strong>
            </span>
            <Icon name="edit" size={21} />
          </button>
        ))}
      </div>
      <div className="review-primary">
        <PrimaryButton onClick={onSubmit}>{fieldForm(locale).submit}</PrimaryButton>
      </div>
    </section>
  );
}

function Analysing({ locale }: { locale: Locale }) {
  const text = (i18n[locale as keyof typeof i18n] ?? enI18n).analysing;
  return (
    <section className="analysing-screen screen">
      <div className="stripe-wipe">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="analysing-field">
        <div>
          <Icon name="sprout" size={54} />
        </div>
        <span />
        <span />
        <span />
      </div>
      <div className="analysing-copy" role="status">
        <h1>{text.title}</h1>
        <p>{text.detail}</p>
      </div>
    </section>
  );
}

type CropResult = {
  name: string;
  local: Record<Locale, string>;
  tone: string;
  score: number;
  fit: string;
  reason: string;
  facts: Array<{ icon: IconName; label: string; value: string }>;
  why: string[];
  warning: string;
  sowing: [number, number];
  water: string;
  duration: string;
  risk: string;
};

// SAMPLE RESULT DATA — replace with the agronomy rule table before launch.
// Farmer sample: Black soil, Kharif, Medium rain, Rainfed.
const sampleCrops: CropResult[] = [
  {
    name: "Tur",
    local: { en: "Pigeon pea", kn: "ತೊಗರಿ", hi: "अरहर" },
    tone: "crop-tur",
    score: 5,
    fit: "Very good fit",
    reason: "A strong rainfed crop for your black soil and Kharif rainfall.",
    facts: [
      { icon: "calendar", label: "Sow", value: "June – July" },
      { icon: "clock", label: "Harvest", value: "150–180 days" },
      { icon: "water", label: "Water", value: "Low" },
    ],
    why: [
      "Black soil holds water, which suits Tur in a rainfed season.",
      "Your medium rainfall forecast is enough for establishment without heavy irrigation.",
      "Kharif sowing matches the crop’s warm growing period.",
      "Tur also handles short dry spells better than many pulse crops.",
    ],
    warning: "Avoid standing water. Drain low patches after heavy rain.",
    sowing: [5, 7],
    water: "Low",
    duration: "150–180 d",
    risk: "Low",
  },
  {
    name: "Jowar",
    local: { en: "Sorghum", kn: "ಜೋಳ", hi: "ज्वार" },
    tone: "crop-jowar",
    score: 4,
    fit: "Good fit",
    reason: "Reliable in medium rain and able to cope with a dry finish.",
    facts: [
      { icon: "calendar", label: "Sow", value: "June – July" },
      { icon: "clock", label: "Harvest", value: "100–120 days" },
      { icon: "water", label: "Water", value: "Low" },
    ],
    why: [
      "Jowar grows well with the medium rainfall expected in your district.",
      "It can use moisture stored by black soil through a dry spell.",
      "Its shorter season reduces exposure to late-season rain failure.",
    ],
    warning: "Watch for shoot fly during the first three weeks.",
    sowing: [5, 7],
    water: "Low",
    duration: "100–120 d",
    risk: "Medium",
  },
  {
    name: "Cotton",
    local: { en: "Cotton", kn: "ಹತ್ತಿ", hi: "कपास" },
    tone: "crop-cotton",
    score: 4,
    fit: "Good fit",
    reason: "Deep black soil supports its roots and stores useful rainwater.",
    facts: [
      { icon: "calendar", label: "Sow", value: "May – July" },
      { icon: "clock", label: "Harvest", value: "160–190 days" },
      { icon: "water", label: "Water", value: "Medium" },
    ],
    why: [
      "Deep black soil is naturally suited to Cotton root growth.",
      "The soil stores monsoon rain for the crop’s longer season.",
      "Medium rainfall is workable when the field drains well.",
    ],
    warning: "Rainfed Cotton has more risk if the monsoon ends early. Scout for pink bollworm.",
    sowing: [4, 7],
    water: "Medium",
    duration: "160–190 d",
    risk: "Higher",
  },
];

function CropIllustration({ crop }: { crop: CropResult }) {
  return (
    <svg
      className={`result-crop-art art-${crop.name.toLowerCase()}`}
      viewBox="0 0 240 280"
      aria-hidden="true"
    >
      <path
        className="plant-stem"
        d="M118 262V72M116 128 69 98M120 163l55-40M117 200l-58-35M121 226l53-34"
      />
      <path className="plant-leaf" d="M111 129C76 131 62 116 62 92c31-2 48 11 49 37Z" />
      <path className="plant-leaf" d="M125 164c37 1 54-17 56-47-34 0-54 16-56 47Z" />
      <path className="plant-leaf" d="M110 202c-36 1-51-14-53-42 31-1 49 13 53 42Z" />
      <path className="plant-leaf" d="M126 228c34 1 50-15 52-42-31 0-49 14-52 42Z" />
      {crop.name === "Cotton" ? (
        <>
          <circle className="crop-fruit light-fruit" cx="117" cy="58" r="28" />
          <path className="fruit-line" d="M117 31v54M90 58h54M98 39l39 38M137 39 98 77" />
        </>
      ) : crop.name === "Jowar" ? (
        <path className="crop-fruit grain-head" d="M115 18c-30 12-31 47 2 65 32-19 31-54-2-65Z" />
      ) : (
        <>
          <path className="crop-fruit pod" d="M86 72c-20 7-26 26-13 42 20-6 29-25 13-42Z" />
          <path className="crop-fruit pod" d="M161 85c20 7 26 26 13 42-20-6-29-25-13-42Z" />
          <circle className="seed-dot" cx="80" cy="94" r="4" />
          <circle className="seed-dot" cx="168" cy="106" r="4" />
        </>
      )}
      <path className="ground-line" d="M54 263h128" />
    </svg>
  );
}

function ResultFit({ crop, active }: { crop: CropResult; active: boolean }) {
  return (
    <div className="result-fit">
      <div>
        <strong>{crop.fit}</strong>
        <span>{crop.score}/5</span>
      </div>
      <div className={`result-furrows ${active ? "is-growing" : ""}`}>
        {[1, 2, 3, 4, 5].map((row) => (
          <span className={row <= crop.score ? "is-filled" : ""} key={row}>
            <i />
            <i />
            <i />
          </span>
        ))}
      </div>
    </div>
  );
}

function WhySheet({
  crop,
  open,
  onToggle,
  children,
}: {
  crop: CropResult;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  const strings = useScreenCopy();
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const [dragStart, setDragStart] = useState<number | null>(null);
  return (
    <div
      className={`why-sheet ${open ? "is-open" : ""}`}
      onTouchEnd={(event) => {
        if (dragStart === null) return;
        const distance = event.changedTouches[0].clientY - dragStart;
        if ((!open && distance < -35) || (open && distance > 35)) onToggle();
        setDragStart(null);
      }}
      onTouchStart={(event) => setDragStart(event.touches[0].clientY)}
    >
      <button aria-expanded={open} className="why-handle" onClick={onToggle} type="button">
        <span />
        <div>
          <strong>{strings.screenCopy.why}</strong>
          <small>{open ? "Swipe down to close" : "Pull up for your field reasons"}</small>
        </div>
        <Icon name={open ? "close" : "chevron"} />
      </button>
      <div className="why-content" hidden={!open}>
        {children}
        <div className="why-points">
          {crop.why.map((reason, index) => (
            <p key={reason}>
              <span>{index + 1}</span>
              {reason}
            </p>
          ))}
        </div>
        <div className="watch-block">
          <Icon name="alert" />
          <div>
            <strong>{strings.screenCopy.caution}</strong>
            <p>{crop.warning}</p>
          </div>
        </div>
        <div className="sowing-timeline">
          <div>
            <strong>{strings.screenCopy.sow}</strong>
            <span>{crop.facts[0].value}</span>
          </div>
          <div className="month-track">
            {months.map((month, index) => (
              <span
                className={index >= crop.sowing[0] && index <= crop.sowing[1] ? "is-active" : ""}
                key={month}
              >
                {month}
              </span>
            ))}
          </div>
        </div>
        <div className="expert-block">
          <h3>{strings.screenCopy.expert}</h3>
          <a href="tel:18001801551">
            <span>
              <Icon name="phone" />
            </span>
            <div>
              <strong>{strings.screenCopy.call}</strong>
              <small>1800-180-1551 · Verify before launch</small>
            </div>
            <Icon name="chevron" />
          </a>
          <button
            onClick={() =>
              window.open(
                "https://www.google.com/maps/search/?api=1&query=Krishi+Vigyan+Kendra",
                "_blank",
                "noopener,noreferrer",
              )
            }
            type="button"
          >
            <span>
              <Icon name="location" />
            </span>
            <div>
              <strong>{strings.screenCopy.kvk}</strong>
              <small>{strings.screenCopy.nearest}</small>
            </div>
            <Icon name="chevron" />
          </button>
        </div>
      </div>
    </div>
  );
}

function CompareSheet({ onClose, crops }: { onClose: () => void; crops: CropResult[] }) {
  const strings = useScreenCopy();
  const rows: Array<{ label: string; key: keyof CropResult; best: number[] }> = [
    { label: "Fit", key: "fit", best: [0] },
    { label: "Water", key: "water", best: [0, 1] },
    { label: "Duration", key: "duration", best: [1] },
    { label: "Risk", key: "risk", best: [0] },
  ];
  return (
    <div className="sheet-backdrop result-backdrop">
      <div
        aria-modal="true"
        aria-label={strings.screenCopy.compare}
        className="bottom-sheet compare-sheet"
        role="dialog"
      >
        <span className="drag-handle" />
        <div className="sheet-heading">
          <div>
            <span className="sheet-icon">
              <Icon name="field" />
            </span>
            <h2>Compare your top 3</h2>
          </div>
          <button aria-label={strings.copy.close} onClick={onClose} type="button">
            <Icon name="close" />
          </button>
        </div>
        <div
          className="compare-table"
          role="region"
          aria-label={strings.screenCopy.comparison}
          tabIndex={0}
        >
          <div className="compare-head">
            <span />
            {crops.map((crop) => (
              <strong className={crop.tone} key={crop.name}>
                {crop.name}
              </strong>
            ))}
          </div>
          {rows.map((row) => (
            <div className="compare-row" key={row.label}>
              <strong>{row.label}</strong>
              {crops.map((crop, index) => (
                <span key={crop.name}>
                  {String(crop[row.key])}
                  {row.best.includes(index) && <b>{strings.screenCopy.best}</b>}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ShareSheet({
  crop,
  answers,
  onClose,
}: {
  crop: CropResult;
  answers: Answers;
  onClose: () => void;
}) {
  const strings = useScreenCopy();
  const send = async () => {
    const message = `${crop.name}: ${crop.fit}. ${answers.soil} · ${answers.season} · ${answers.rain} rain · ${answers.water}. Crop Advisor · TODO-VERIFY: confirm crop suitability with a local agriculture expert.`;
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const context = canvas.getContext("2d");
    if (context) {
      const styles = getComputedStyle(document.documentElement);
      context.fillStyle = styles.getPropertyValue(
        crop.name === "Tur" ? "--marigold" : crop.name === "Jowar" ? "--bougainvillea" : "--cyan",
      );
      context.fillRect(0, 0, 1080, 1080);
      context.fillStyle = styles.getPropertyValue("--ink");
      context.font = "800 110px sans-serif";
      context.fillText(crop.name, 90, 200);
      context.font = "700 44px sans-serif";
      context.fillText(crop.fit, 90, 290);
      context.font = "500 38px sans-serif";
      context.fillText(`${answers.soil} · ${answers.season}`, 90, 760);
      context.fillText(`${answers.rain} rain · ${answers.water}`, 90, 820);
      context.font = "700 42px sans-serif";
      context.fillText("Crop Advisor", 90, 960);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (
        blob &&
        navigator.share &&
        navigator.canShare?.({
          files: [new File([blob], `${crop.name}-crop-advisor.png`, { type: "image/png" })],
        })
      ) {
        await navigator.share({
          files: [new File([blob], `${crop.name}-crop-advisor.png`, { type: "image/png" })],
          text: message,
        });
        return;
      }
    }
    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <div className="sheet-backdrop result-backdrop">
      <div
        aria-modal="true"
        aria-label={strings.screenCopy.share}
        className="bottom-sheet share-sheet"
        role="dialog"
      >
        <span className="drag-handle" />
        <div className="sheet-heading">
          <div>
            <span className="sheet-icon">
              <Icon name="share" />
            </span>
            <h2>{strings.screenCopy.shareTitle}</h2>
          </div>
          <button aria-label={strings.copy.close} onClick={onClose} type="button">
            <Icon name="close" />
          </button>
        </div>
        <div className={`share-card ${crop.tone}`}>
          <Logo />
          <div>
            <span>{strings.screenCopy.bestMatch}</span>
            <h3>{crop.name}</h3>
            <strong>{crop.fit}</strong>
          </div>
          <CropIllustration crop={crop} />
          <p>
            {answers.soil} · {answers.season} · {answers.rain} rain · {answers.water}
          </p>
        </div>
        <PrimaryButton icon="share" onClick={send}>
          {strings.screenCopy.whatsapp}
        </PrimaryButton>
      </div>
    </div>
  );
}

function NoStrongMatch({
  locale,
  crops,
  improve,
}: {
  locale: Locale;
  crops: CropResult[];
  improve: RecommendationResponse["improve"];
}) {
  const labels = (i18n[locale as keyof typeof i18n] ?? enI18n).noMatch;
  return (
    <section className="no-match-screen screen">
      <span className="review-icon">
        <Icon name="field" />
      </span>
      <h1>{labels.title}</h1>
      <p>{crops.length ? labels.closest : labels.empty}</p>
      <div className="closest-crops">
        {crops.slice(0, 2).map((crop) => (
          <strong className={crop.tone} key={crop.name}>
            {crop.name}
          </strong>
        ))}
      </div>
      {improve.length > 0 && <h2>{labels.changes}</h2>}
      <div className="improve-chips">
        {improve.map((hint) => {
          const option = Object.keys(enumLabelMap).find((label) => apiEnum(label) === hint.option);
          const field = fieldForm(locale).fields[hint.factor === "water" ? 3 : 1];
          return (
            <span key={hint.change}>
              <Icon name={hint.factor === "water" ? "water" : "calendar"} />
              {option && locale !== "en-IN" ? (
                <>
                  {field} · {optionText(locale, option)}
                </>
              ) : (
                hint.change
              )}
            </span>
          );
        })}
      </div>
    </section>
  );
}

function Results({
  locale,
  answers,
  crops,
  noStrongMatch,
  improve,
  excluded,
  coordinates,
  onSave,
}: {
  locale: Locale;
  answers: Answers;
  crops: CropResult[];
  noStrongMatch: boolean;
  improve: RecommendationResponse["improve"];
  excluded: RecommendationResponse["excluded"];
  coordinates?: { lat: number; lon: number } | null;
  onSave: (crop: CropResult) => void;
}) {
  const strings = useScreenCopy();
  const labels = (i18n[locale as keyof typeof i18n] ?? enI18n).resultControls;
  const selectedLanguage = languages.find((item) => item.locale === locale);
  const [active, setActive] = useState(0);
  const [whyOpen, setWhyOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const crop = crops[active];
  const strongMatches = crops.filter((item) => item.score >= 3);

  if (noStrongMatch || strongMatches.length < 1)
    return (
      <>
        <NoStrongMatch locale={locale} crops={crops} improve={improve} />
        {farmerFeatureFlags.whatIf && <WhatIf answers={answers} locale={locale} />}
        {farmerFeatureFlags.otherCrops && <OtherCrops locale={locale} excluded={excluded} />}
      </>
    );

  const move = (direction: number) => {
    setActive((current) => Math.max(0, Math.min(crops.length - 1, current + direction)));
    setWhyOpen(false);
    setSaved(false);
  };

  return (
    <section
      className={`results-screen screen ${crop.tone}`}
      onTouchEnd={(event) => {
        if (touchStart === null) return;
        const distance = event.changedTouches[0].clientX - touchStart;
        if (Math.abs(distance) > 45) move(distance < 0 ? 1 : -1);
        setTouchStart(null);
      }}
      onTouchStart={(event) => setTouchStart(event.touches[0].clientX)}
    >
      {!selectedLanguage?.reviewed && (
        <p className="machine-translation-warning">{strings.notice}</p>
      )}
      <div className="result-pattern" />
      <header className="result-topbar">
        <span className="rank-pill">
          #{active + 1} {labels.match}
        </span>
        <div>
          <button
            aria-label={labels.listenResult}
            className={speaking ? "is-speaking" : ""}
            onClick={() => {
              setSpeaking(true);
              speakText(
                `${crop.local[locale]}. ${crop.name}. ${crop.fit}. ${crop.reason}`,
                locale,
                () => setSpeaking(false),
              );
            }}
            type="button"
          >
            <Icon name="speaker" />
            <span>{labels.listen}</span>
          </button>
          <button
            aria-label={saved ? labels.saved : labels.saveResult}
            className={saved ? "is-saved" : ""}
            onClick={() => {
              setSaved(!saved);
              if (!saved) onSave(crop);
            }}
            type="button"
          >
            <Icon name={saved ? "check" : "save"} />
            <span>{saved ? labels.saved : labels.save}</span>
          </button>
          <button aria-label={labels.shareResult} onClick={() => setShareOpen(true)} type="button">
            <Icon name="share" />
            <span>{labels.share}</span>
          </button>
        </div>
      </header>

      <div className="poster-stage" key={crop.name}>
        <div className="crop-title">
          <span>{crop.local[locale]}</span>
          <h1>{crop.name}</h1>
          {locale !== "en-IN" && <small>{crop.local.en}</small>}
        </div>
        <CropIllustration crop={crop} />
        <div className="poster-info">
          <ResultFit active crop={crop} />
          <p>{crop.reason}</p>
          <div className="fact-row">
            {crop.facts.map((fact) => (
              <span key={fact.label}>
                <Icon name={fact.icon} size={18} />
                <small>{fact.label}</small>
                <strong>{fact.value}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="result-navigation">
        <button className="compare-button" onClick={() => setCompareOpen(true)} type="button">
          {labels.compare}
        </button>
        <div className="crop-pager" aria-label={labels.results}>
          {crops.map((item, index) => (
            <button
              aria-label={`${labels.show} ${item.name}`}
              aria-pressed={active === index}
              className={item.tone}
              key={item.name}
              onClick={() => {
                setActive(index);
                setSaved(false);
              }}
              type="button"
            >
              <Icon name="sprout" size={18} />
            </button>
          ))}
        </div>
      </div>

      <WhySheet crop={crop} onToggle={() => setWhyOpen(!whyOpen)} open={whyOpen}>
        <SowingForecast
          locale={locale}
          labels={(i18n[locale as keyof typeof i18n] ?? enI18n).weather}
          lat={coordinates?.lat}
          lon={coordinates?.lon}
          enabled={farmerFeatureFlags.sowingForecast}
        />
        {farmerFeatureFlags.whatIf && <WhatIf answers={answers} locale={locale} />}
        {farmerFeatureFlags.otherCrops && <OtherCrops locale={locale} excluded={excluded} />}
      </WhySheet>
      {compareOpen && <CompareSheet crops={crops} onClose={() => setCompareOpen(false)} />}
      {shareOpen && (
        <ShareSheet answers={answers} crop={crop} onClose={() => setShareOpen(false)} />
      )}
    </section>
  );
}

type SavedField = {
  id: number;
  name: string;
  soil: string;
  tone: string;
  result: string;
  date: string;
  checkIn?: { answer: string; note: string; date: string };
  seasonRecord?: SeasonRecord;
};

function InnerHeader({
  title,
  onBack,
  action,
}: {
  title: string;
  onBack: () => void;
  action?: ReactNode;
}) {
  const strings = useScreenCopy();
  return (
    <header className="inner-header">
      <button aria-label={strings.questions.back} onClick={onBack} type="button">
        <Icon name="back" />
      </button>
      <strong>{title}</strong>
      <div>{action}</div>
    </header>
  );
}

function StickerToast({ message, kind }: { message: string; kind: "tick" | "cross" }) {
  return (
    <div className={`sticker-toast toast-${kind}`} role="status">
      <span>
        <Icon name={kind === "tick" ? "check" : "close"} size={20} />
      </span>
      <strong>{message}</strong>
    </div>
  );
}

function ActionLoading({ label }: { label: string }) {
  const strings = useScreenCopy();
  return (
    <div className="action-loading" role="status">
      <div className="loading-field">
        <span>
          <i />
          <i />
          <i />
        </span>
        <span>
          <i />
          <i />
          <i />
        </span>
        <span>
          <i />
          <i />
          <i />
        </span>
      </div>
      <strong>{label}</strong>
      <small>{strings.screenCopy.safe}</small>
    </div>
  );
}

function EmptyFields({ onAdd }: { onAdd: () => void }) {
  const strings = useScreenCopy();
  return (
    <div className="fields-empty">
      <div className="empty-field-art">
        <span className="empty-sun" />
        <Icon name="sprout" size={84} />
        <i />
        <i />
        <i />
      </div>
      <h1>{strings.screenCopy.empty}</h1>
      <p>{strings.screenCopy.emptyDetail}</p>
      <PrimaryButton onClick={onAdd}>{strings.screenCopy.first}</PrimaryButton>
    </div>
  );
}

function MyFields({
  locale,
  fields,
  onBack,
  onAdd,
  onCheckIn,
}: {
  locale: Locale;
  fields: SavedField[];
  onBack: () => void;
  onAdd: () => void;
  onCheckIn: (field: SavedField) => void;
}) {
  const strings = useScreenCopy();
  return (
    <section className="my-fields-screen screen">
      <InnerHeader
        action={
          fields.length ? (
            <button
              aria-label={strings.screenCopy.add}
              className="header-add"
              onClick={onAdd}
              type="button"
            >
              +
            </button>
          ) : undefined
        }
        onBack={onBack}
        title={strings.copy.myFields}
      />
      {fields.length === 0 ? (
        <EmptyFields onAdd={onAdd} />
      ) : (
        <div className="fields-content">
          <div className="fields-heading">
            <h1>{strings.screenCopy.saved}</h1>
            <p>{strings.screenCopy.offline}</p>
          </div>
          <div className="field-card-list">
            {fields.map((field) => (
              <article className={`saved-field-card ${field.tone}`} key={field.id}>
                <div className="saved-field-top">
                  <span>
                    <Icon name="field" size={27} />
                  </span>
                  <small>{field.soil}</small>
                </div>
                <h2>{field.name}</h2>
                <div className="field-last-result">
                  <span>{strings.screenCopy.last}</span>
                  <strong>{field.result}</strong>
                  <small>{field.date}</small>
                </div>
                {farmerFeatureFlags.seasonMemory && (
                  <SeasonMemory
                    locale={locale}
                    record={field.seasonRecord}
                    checkIn={field.checkIn}
                  />
                )}
                {field.checkIn && (
                  <div className="check-in-saved">
                    <Icon name="check" size={17} /> Last check-in: {field.checkIn.answer}
                  </div>
                )}
                <button onClick={() => onCheckIn(field)} type="button">
                  {strings.screenCopy.checkin} <Icon name="chevron" size={19} />
                </button>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function SeasonCheckIn({
  field,
  onBack,
  onSubmit,
  onSaved,
  onFeedback,
}: {
  field: SavedField;
  onBack: () => void;
  onSubmit: (answer: string, note: string) => void;
  onSaved: () => void;
  onFeedback: (outcome: "great" | "okay" | "bad") => void;
}) {
  const strings = useScreenCopy();
  const [answer, setAnswer] = useState(field.checkIn?.answer ?? "");
  const [note, setNote] = useState(field.checkIn?.note ?? "");
  const [thanks, setThanks] = useState(false);
  const choices = [
    { label: "Great", face: "smile", detail: "I would grow it again", tone: "lime" },
    { label: "Okay", face: "flat", detail: "Some things worked", tone: "marigold" },
    { label: "Not good", face: "sad", detail: "It did not work for me", tone: "chilli" },
  ];

  if (thanks) {
    return (
      <section className="thanks-screen screen">
        <div className="thanks-sprout">
          <Icon name="sprout" size={86} />
        </div>
        <h1>{strings.screenCopy.thanks}</h1>
        <p>{strings.screenCopy.thanksDetail}</p>
        <PrimaryButton onClick={onSaved}>{strings.screenCopy.fieldsBack}</PrimaryButton>
      </section>
    );
  }

  return (
    <section className="check-in-screen screen">
      <InnerHeader onBack={onBack} title={field.name} />
      <div className="check-in-copy">
        <span>{strings.screenCopy.checkin}</span>
        <h1>{strings.screenCopy.checkinTitle}</h1>
        <p>
          {field.result} · {field.date}
        </p>
      </div>
      <div className="feeling-grid">
        {choices.map((choice) => (
          <button
            aria-pressed={answer === choice.label}
            className={`${choice.tone} ${answer === choice.label ? "is-selected" : ""}`}
            key={choice.label}
            onClick={() => setAnswer(choice.label)}
            type="button"
          >
            <span className={`folk-face face-${choice.face}`}>
              <i />
              <i />
              <b />
            </span>
            <strong>{choice.label}</strong>
            <small>{choice.detail}</small>
            {answer === choice.label && (
              <em>
                <Icon name="check" size={16} />
              </em>
            )}
          </button>
        ))}
      </div>
      <div className="voice-note">
        <label htmlFor="season-note">Add a short note (optional)</label>
        <textarea
          id="season-note"
          className="w-full min-h-24"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <div className="check-in-action">
        <PrimaryButton
          disabled={!answer}
          onClick={() => {
            onSubmit(answer, note);
            onFeedback(answer === "Great" ? "great" : answer === "Okay" ? "okay" : "bad");
            setThanks(true);
          }}
        >
          {strings.resultControls.save}
        </PrimaryButton>
      </div>
    </section>
  );
}

function HowItWorks({ locale, onBack }: { locale: Locale; onBack: () => void }) {
  const strings = useScreenCopy();
  const selectedLanguage = languages.find((item) => item.locale === locale);
  return (
    <section className="how-screen screen">
      <InnerHeader onBack={onBack} title={strings.screenCopy.how} />
      {!selectedLanguage?.reviewed && (
        <p className="machine-translation-warning">{strings.notice}</p>
      )}
      <div className="how-hero">
        <span className="hero-kicker">
          <Icon name="sprout" size={18} />
          {strings.screenCopy.guidance}
        </span>
        <h1>{(i18n[locale as keyof typeof i18n] ?? enI18n).screenHeadings.intro}</h1>
        <p>{strings.screenCopy.guidanceDetail}</p>
      </div>
      <div className="folk-diagram">
        <div>
          <span>
            <Icon name="field" />
          </span>
          <strong>{strings.screenCopy.field}</strong>
          <small>Soil · season · rain · water</small>
        </div>
        <i>
          <Icon name="arrow" />
        </i>
        <div>
          <span>
            <Icon name="gear" />
          </span>
          <strong>Rules + model</strong>
          <small>{strings.screenCopy.combinations}</small>
        </div>
        <i>
          <Icon name="arrow" />
        </i>
        <div>
          <span>
            <Icon name="sprout" />
          </span>
          <strong>{strings.screenCopy.three}</strong>
          <small>{strings.screenCopy.ranked}</small>
        </div>
      </div>
      <div className="how-sections">
        <article className="how-rules">
          <span>1</span>
          <div>
            <h2>{(i18n[locale as keyof typeof i18n] ?? enI18n).screenHeadings.rules}</h2>
            <p>{(i18n[locale as keyof typeof i18n] ?? enI18n).howBody.rules}</p>
          </div>
        </article>
        <article className="how-model">
          <span>2</span>
          <div>
            <h2>{(i18n[locale as keyof typeof i18n] ?? enI18n).screenHeadings.model}</h2>
            <p>{(i18n[locale as keyof typeof i18n] ?? enI18n).howBody.model}</p>
          </div>
        </article>
        <article className="how-data">
          <span>3</span>
          <div>
            <h2>{(i18n[locale as keyof typeof i18n] ?? enI18n).screenHeadings.privacy}</h2>
            <p>{(i18n[locale as keyof typeof i18n] ?? enI18n).howBody.data}</p>
          </div>
        </article>
        <article className="how-guidance">
          <span>4</span>
          <div>
            <h2>{(i18n[locale as keyof typeof i18n] ?? enI18n).screenHeadings.advice}</h2>
            <p>{(i18n[locale as keyof typeof i18n] ?? enI18n).howBody.guidance}</p>
          </div>
        </article>
      </div>
    </section>
  );
}

function BigSwitch({
  checked,
  label,
  detail,
  onChange,
}: {
  checked: boolean;
  label: string;
  detail: string;
  onChange: () => void;
}) {
  return (
    <button aria-pressed={checked} className="big-switch-row" onClick={onChange} type="button">
      <span>
        <strong>{label}</strong>
        <small>{detail}</small>
      </span>
      <i>
        <b />
      </i>
    </button>
  );
}

function SettingsScreen({
  locale,
  voiceOn,
  textSize,
  highContrast,
  dataSaver,
  onBack,
  onLanguage,
  onVoice,
  onTextSize,
  onContrast,
  onDataSaver,
  onClear,
  onHow,
  onStates,
}: {
  locale: Locale;
  voiceOn: boolean;
  textSize: number;
  highContrast: boolean;
  dataSaver: boolean;
  onBack: () => void;
  onLanguage: () => void;
  onVoice: () => void;
  onTextSize: (value: number) => void;
  onContrast: () => void;
  onDataSaver: () => void;
  onClear: () => void;
  onHow: () => void;
  onStates: () => void;
}) {
  const labels = (i18n[locale as keyof typeof i18n] ?? enI18n).settings;
  const language = languages.find((item) => item.locale === locale)?.label ?? "English";
  return (
    <section className="settings-screen screen">
      <InnerHeader onBack={onBack} title={labels.title} />
      <div className="settings-content">
        <section className="settings-group">
          <h2>{(i18n[locale as keyof typeof i18n] ?? enI18n).screenHeadings.access}</h2>
          <button className="settings-link" onClick={onLanguage} type="button">
            <span className="settings-icon">
              <Icon name="language" />
            </span>
            <span>
              <strong>{labels.language}</strong>
              <small>{language}</small>
            </span>
            <Icon name="chevron" />
          </button>
          <BigSwitch
            checked={voiceOn}
            detail={labels.voiceDetail}
            label={labels.voice}
            onChange={onVoice}
          />
          <div className="text-size-setting">
            <div>
              <strong>{labels.size}</strong>
              <small>{labels.sizeDetail}</small>
            </div>
            <div>
              {[0, 1, 2].map((size) => (
                <button
                  aria-label={`${labels.size} ${size + 1}`}
                  aria-pressed={textSize === size}
                  key={size}
                  onClick={() => onTextSize(size)}
                  type="button"
                >
                  A
                </button>
              ))}
            </div>
          </div>
          <BigSwitch
            checked={highContrast}
            detail={labels.contrastDetail}
            label={labels.contrast}
            onChange={onContrast}
          />
        </section>
        <section className="settings-group">
          <h2>{(i18n[locale as keyof typeof i18n] ?? enI18n).screenHeadings.data}</h2>
          <BigSwitch
            checked={dataSaver}
            detail={labels.saverDetail}
            label={labels.saver}
            onChange={onDataSaver}
          />
          <button className="settings-link" onClick={onClear} type="button">
            <span className="settings-icon chilli-icon">
              <Icon name="trash" />
            </span>
            <span>
              <strong>{labels.clear}</strong>
              <small>{labels.clearDetail}</small>
            </span>
            <Icon name="chevron" />
          </button>
        </section>
        <section className="settings-group">
          <h2>{(i18n[locale as keyof typeof i18n] ?? enI18n).screenHeadings.about}</h2>
          <button className="settings-link" onClick={onHow} type="button">
            <span className="settings-icon">
              <Icon name="eye" />
            </span>
            <span>
              <strong>{labels.how}</strong>
              <small>{labels.howDetail}</small>
            </span>
            <Icon name="chevron" />
          </button>
          <button className="settings-link" onClick={onStates} type="button">
            <span className="settings-icon">
              <Icon name="wifi" />
            </span>
            <span>
              <strong>{labels.connection}</strong>
              <small>{labels.connectionDetail}</small>
            </span>
            <Icon name="chevron" />
          </button>
        </section>
      </div>
    </section>
  );
}

function SystemStates({
  onBack,
  onOpenFields,
  onOpenLocation,
  onOpenQuestions,
  onOpenSoilReview,
}: {
  onBack: () => void;
  onOpenFields: () => void;
  onOpenLocation: () => void;
  onOpenQuestions: () => void;
  onOpenSoilReview: () => void;
}) {
  const strings = useScreenCopy();
  const [installOpen, setInstallOpen] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const actions = [
    { label: "Open saved fields", run: onOpenFields },
    { label: "Set field location", run: onOpenLocation },
    { label: "Answer by tapping", run: onOpenQuestions },
    { label: "Enter soil readings manually", run: onOpenSoilReview },
    { label: "Install app", run: () => setInstallOpen(true) },
  ];

  return (
    <section className="states-screen screen">
      <InnerHeader onBack={onBack} title={strings.screenCopy.messages} />
      <div className="states-intro">
        <h1>{strings.settings.connection}</h1>
        <p role="status">
          {online
            ? "This device is online."
            : "This device is offline. Saved fields and local recommendations are available."}
        </p>
      </div>
      <div className="state-card-list">
        {actions.map(({ label, run }) => (
          <button type="button" className="manual-button" key={label} onClick={run}>
            {label}
          </button>
        ))}
      </div>
      {installOpen && (
        <div className="sheet-backdrop">
          <div
            aria-modal="true"
            aria-label={strings.screenCopy.install}
            className="bottom-sheet install-sheet"
            role="dialog"
          >
            <span className="drag-handle" />
            <div className="sheet-heading">
              <div>
                <span className="sheet-icon">
                  <Icon name="download" />
                </span>
                <h2>{strings.screenCopy.install}</h2>
              </div>
              <button
                aria-label={strings.copy.close}
                onClick={() => setInstallOpen(false)}
                type="button"
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="install-steps">
              <p>
                <span>1</span>
                {strings.screenCopy.menu}
              </p>
              <p>
                <span>2</span>
                {strings.screenCopy.addHome}
              </p>
              <p>
                <span>3</span>
                {strings.screenCopy.launch}
              </p>
            </div>
            <PrimaryButton onClick={() => setInstallOpen(false)}>
              {strings.screenCopy.understood}
            </PrimaryButton>
          </div>
        </div>
      )}
    </section>
  );
}

function Home({
  locale,
  coordinates,
  locationLabel,
  rainBand,
  languageLabel,
  onLanguage,
  onQuestions,
  onScan,
  onFields,
  onSettings,
}: {
  locale: Locale;
  coordinates: { lat: number; lon: number } | null;
  locationLabel: string;
  rainBand: string | null;
  languageLabel: string;
  onLanguage: () => void;
  onQuestions: () => void;
  onScan: () => void;
  onFields: () => void;
  onSettings: () => void;
}) {
  const strings = useScreenCopy();
  const t = copy[locale];

  return (
    <section className="home-screen screen">
      <div className="field-header">
        <div className="field-pattern" />
        <header className="home-topbar">
          <Logo light />
          <div className="utility-chips">
            <button
              aria-label={`${t.changeLanguage}: ${languageLabel}`}
              onClick={onLanguage}
              type="button"
            >
              <Icon name="language" size={18} />
              <span>{languageLabel}</span>
            </button>
            <button aria-label={strings.settings.title} onClick={onSettings} type="button">
              <Icon name="gear" size={20} />
            </button>
          </div>
        </header>
        <div className="field-greeting">
          <span>{t.homeGreeting}</span>
          <h1>{locationLabel}</h1>
          <div className="season-chip">
            <Icon name="sprout" size={19} />
            {t.season}
          </div>
        </div>
        <div className="header-furrows" aria-hidden="true">
          <div className="grain-row">
            {Array.from({ length: 7 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
          <span />
          <span />
          <span />
        </div>
        <div className="rain-strip">
          <span className="rain-icon">
            <Icon name="rain" size={29} />
          </span>
          <div>
            <small>{t.rainOutlook}</small>
            <strong>
              {rainBand
                ? optionText(locale, rainBand[0].toUpperCase() + rainBand.slice(1))
                : fieldForm(locale).unavailable}
            </strong>
            <span>{rainBand ? fieldForm(locale).historical : fieldForm(locale).manualRain}</span>
          </div>
        </div>
      </div>

      <div className="home-actions">
        <PrimaryButton extraClass="find-crop-button" onClick={onQuestions}>
          {t.findCrop}
        </PrimaryButton>
        <SowingForecast
          locale={locale}
          labels={(i18n[locale as keyof typeof i18n] ?? enI18n).weather}
          lat={coordinates?.lat}
          lon={coordinates?.lon}
        />

        <div className="quiet-actions">
          <button onClick={onScan} type="button">
            <span className="quiet-icon scan-color">
              <Icon name="scan" size={29} />
            </span>
            <span>
              <strong>{t.scanCard}</strong>
              <small>{t.scanHint}</small>
            </span>
            <Icon name="chevron" size={22} />
          </button>
          <button onClick={onFields} type="button">
            <span className="quiet-icon field-color">
              <Icon name="field" size={29} />
            </span>
            <span>
              <strong>{t.myFields}</strong>
              <small>{t.fieldsHint}</small>
            </span>
            <Icon name="chevron" size={22} />
          </button>
        </div>
        <details className="home-guides">
          <summary>
            {(
              {
                "hi-IN": "खेत की मार्गदर्शिकाएँ",
                "kn-IN": "ಹೊಲದ ಕೈಪಿಡಿಗಳು",
                "ta-IN": "வயல் வழிகாட்டிகள்",
                "te-IN": "పొలం మార్గదర్శకాలు",
              } as Record<string, string>
            )[locale] ?? "Field guides"}
          </summary>
          <a
            href={
              locale === "en-IN"
                ? "https://mausam.imd.gov.in/imd_latest/contents/agromet/advisory/benglishmain.php"
                : "https://mausam.imd.gov.in/imd_latest/contents/agromet/advisory/blocalmain.php"
            }
          >
            IMD · District farm weather bulletin
          </a>
          <a href="https://agritech.tnau.ac.in/agriculture/millets_miracle_research.html">
            TNAU · Sorghum, pearl millet and finger millet research
          </a>
          <a href="https://www.icar-crida.res.in/CP-2012/statewiseplans/Karnataka%20%28Pdf%29/UAS%2C%20Dharward/KA9-Gadag%203.2.2011.pdf#page=14">
            ICAR–CRIDA · Gadag district crop plan (2011)
          </a>
        </details>
      </div>
    </section>
  );
}

export default function App() {
  useEffect(() => startOfflineQueue(), []);
  const [screen, setScreen] = useState<Screen>("splash");
  const [locale, setLocale] = useState<Locale>("en-IN");
  const [languageLabel, setLanguageLabel] = useState("English");
  const [fieldColor, setFieldColor] = useState("marigold");
  const [flooding, setFlooding] = useState(false);
  const [locationLabel, setLocationLabel] = useState("Location not set");
  const [questionStart, setQuestionStart] = useState(0);
  const [answers, setAnswers] = useState<Answers>({
    soil: "",
    season: "Kharif",
    rain: "",
    water: "",
  });
  const [fields, setFields] = useState<SavedField[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("crop-advisor-fields") || "[]") as SavedField[];
    } catch {
      return [];
    }
  });
  const [activeField, setActiveField] = useState<SavedField | null>(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const [textSize, setTextSize] = useState(1);
  const [highContrast, setHighContrast] = useState(false);
  const [dataSaver, setDataSaver] = useState(false);
  const [toast, setToast] = useState<{ message: string; kind: "tick" | "cross" } | null>(null);
  const [busy, setBusy] = useState("");
  const [coordinates, setCoordinates] = useState<{ lat: number; lon: number } | null>(null);
  const manualRain = useRef(false);
  const [rainBand, setRainBand] = useState<string | null>(null);
  useEffect(() => {
    setRainBand(null);
    if (!manualRain.current) setAnswers((previous) => ({ ...previous, rain: "" }));
    if (!coordinates || !answers.season) return;
    let current = true;
    void outlook(coordinates.lat, coordinates.lon, apiEnum(answers.season))
      .then((value) => {
        if (!current || !value || !["low", "medium", "high"].includes(value.band)) return;
        setRainBand(value.band);
        if (!manualRain.current)
          setAnswers((previous) => ({
            ...previous,
            rain: value.band[0].toUpperCase() + value.band.slice(1),
          }));
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [coordinates, answers.season]);
  const [cropResults, setCropResults] = useState<CropResult[]>(sampleCrops);
  const [excluded, setExcluded] = useState<RecommendationResponse["excluded"]>([]);
  const [resultSource, setResultSource] = useState("");
  const [resultAnswers, setResultAnswers] = useState<Answers | null>(null);
  const [improve, setImprove] = useState<RecommendationResponse["improve"]>([]);
  const [noStrongMatch, setNoStrongMatch] = useState(false);
  const [recommendationError, setRecommendationError] = useState("");
  const [soilCard, setSoilCard] = useState<SoilValues>();
  const [soilDraft, setSoilDraft] = useState<Partial<SoilValues>>();

  useEffect(() => {
    const timer = window.setTimeout(() => setScreen("language"), 1250);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem("crop-advisor-fields", JSON.stringify(fields));
  }, [fields]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const showToast = (message: string, kind: "tick" | "cross" = "tick") => {
    setToast({ message, kind });
    window.setTimeout(() => setToast(null), 1800);
  };

  const addField = (selectedCrop?: CropResult) => {
    const crop = selectedCrop ?? (resultAnswers ? cropResults[0] : undefined);
    if (!crop || !resultAnswers) {
      setQuestionStart(0);
      setScreen("questions");
      return;
    }
    const now = new Date();
    const nextField: SavedField = {
      id: now.getTime(),
      name: fields.length ? `Field ${fields.length + 1}` : "Home field",
      soil: resultAnswers.soil,
      tone: resultAnswers.soil === "Black / Regur" ? "soil-black" : "soil-red",
      result: `${crop.name} · ${crop.fit}`,
      date: now.toLocaleDateString("en-IN"),
      seasonRecord: seasonRecord(crop, resultAnswers, resultSource, now.toISOString()),
    };
    setFields((current) => [...current, nextField]);
    const anonId = localStorage.getItem("crop-advisor-anon-id") || crypto.randomUUID();
    localStorage.setItem("crop-advisor-anon-id", anonId);
    void queueFieldSync({
      anon_id: anonId,
      field_id: String(nextField.id),
      soil: nextField.soil,
      crop_id: crop.name.toLowerCase(),
      fit: crop.fit,
      saved_at: now.toISOString(),
    }).catch(() => showToast("Saved on this phone; sync unavailable", "cross"));
    showToast("Saved");
  };

  const runRecommendation = async () => {
    setRecommendationError("");
    setExcluded([]);
    setImprove([]);
    setNoStrongMatch(false);
    setResultAnswers({ ...answers });
    try {
      const response = await recommend({
        soil: apiEnum(answers.soil) as Soil,
        season: apiEnum(answers.season) as Season,
        rain: apiEnum(answers.rain) as Rain,
        water: apiEnum(answers.water) as Water,
        lang: locale,
        soil_card: soilCard,
      });
      setCropResults(toCropResults(response));
      setExcluded(response.excluded ?? []);
      setResultSource(
        `Backend rules ${response.rules_version}; TODO-VERIFY: agronomy approval pending`,
      );
      setImprove(response.improve);
      setNoStrongMatch(response.no_strong_match);
    } catch {
      setCropResults([]);
      setResultSource(
        "Bundled backend/app/data/crops.json; TODO-VERIFY: agronomy approval pending",
      );
      const offline = offlineRecommend({
        soil: apiEnum(answers.soil) as Soil,
        season: apiEnum(answers.season) as Season,
        rain: apiEnum(answers.rain) as Rain,
        water: apiEnum(answers.water) as Water,
      });
      if (offline.length)
        setCropResults(
          offline.map(({ crop, score }) => ({
            name: crop.names.en,
            local: crop.names,
            tone: crop.tone,
            score: Math.max(1, Math.round(score / 20)),
            fit:
              score >= 90
                ? "Very good fit"
                : score >= 75
                  ? "Good fit"
                  : score >= 60
                    ? "Fair fit"
                    : "Weak fit",
            reason: "Offline rule result.",
            facts: [
              { icon: "calendar", label: "Sow", value: "TODO-VERIFY" },
              {
                icon: "clock",
                label: "Harvest",
                value: `${crop.duration_days[0]}–${crop.duration_days[1]} days`,
              },
              { icon: "water", label: "Water", value: crop.water_need },
            ],
            why: [],
            warning: crop.cautions.en,
            sowing: (crop.sowing_months[
              apiEnum(answers.season) as keyof typeof crop.sowing_months
            ] || [0, 0]) as [number, number],
            water: crop.water_need,
            duration: `${crop.duration_days[0]}–${crop.duration_days[1]} d`,
            risk: crop.risk,
          })),
        );
      setRecommendationError("You’re offline. Showing the saved rule result.");
    }
    setScreen("results");
  };

  useEffect(() => {
    if (screen === "analysing") void runRecommendation();
  }, [screen]);

  const chooseLanguage = (nextLocale: Locale, label: string, color: string) => {
    setFieldColor(color);
    setFlooding(true);
    window.setTimeout(() => {
      setLocale(nextLocale);
      setLanguageLabel(label);
      setScreen("location");
      setFlooding(false);
    }, 450);
  };

  return (
    <ScreenLocale.Provider value={locale}>
      <main
        lang={locale}
        className={`app-shell script-indic text-size-${textSize} ${highContrast ? "high-contrast" : ""} ${dataSaver ? "data-saver" : ""} ${voiceOn ? "" : "voice-off"}`}
      >
        {screen === "splash" && <Splash />}
        {screen === "language" && <LanguagePicker locale={locale} onChoose={chooseLanguage} />}
        {screen === "location" && (
          <LocationScreen
            locale={locale}
            onContinue={(label, manual) => {
              setLocationLabel(label);
              if (manual) {
                setCoordinates(null);
                setRainBand(null);
              }
              setScreen("home");
            }}
            onLocation={(lat, lon) => {
              setCoordinates({ lat, lon });
            }}
          />
        )}
        {screen === "home" && (
          <Home
            coordinates={coordinates}
            locationLabel={locationLabel}
            rainBand={rainBand}
            languageLabel={languageLabel}
            locale={locale}
            onLanguage={() => setScreen("language")}
            onFields={() => setScreen("fields")}
            onQuestions={() => {
              setQuestionStart(0);
              setScreen("questions");
            }}
            onScan={() => setScreen("scan")}
            onSettings={() => setScreen("settings")}
          />
        )}
        {screen === "questions" && (
          <QuestionFlow
            rainFromOutlook={Boolean(rainBand) && !manualRain.current}
            onRainChoice={() => {
              manualRain.current = true;
            }}
            answers={answers}
            locale={locale}
            onBack={() => setScreen("home")}
            onReview={() => setScreen("review")}
            onSpeak={(text, language, done) => {
              void speak(text, language)
                .then((blob) => {
                  const url = URL.createObjectURL(blob);
                  const audio = new Audio(url);
                  audio.onended = () => {
                    URL.revokeObjectURL(url);
                    done();
                  };
                  return audio.play().catch((error) => {
                    URL.revokeObjectURL(url);
                    throw error;
                  });
                })
                .catch(() => speakText(text, language, done));
            }}
            setAnswers={setAnswers}
            startStep={questionStart}
          />
        )}
        {screen === "review" && (
          <AnswerReview
            locale={locale}
            answers={answers}
            onBack={() => {
              setQuestionStart(3);
              setScreen("questions");
            }}
            onEdit={(step) => {
              setQuestionStart(step);
              setScreen("questions");
            }}
            onSubmit={() => setScreen("analysing")}
          />
        )}
        {screen === "analysing" && <Analysing locale={locale} />}
        {screen === "results" && (
          <Results
            answers={answers}
            coordinates={coordinates}
            crops={cropResults}
            excluded={excluded}
            improve={improve}
            locale={locale}
            noStrongMatch={noStrongMatch}
            onSave={addField}
          />
        )}
        {screen === "scan" && (
          <ScanFlow
            locale={locale}
            onBack={() => setScreen("home")}
            onCaptured={() => setScreen("soil-review")}
            onManual={() => {
              setSoilDraft(soilCard);
              setScreen("soil-review");
            }}
            onImage={async (image) => {
              const parsed = await parseSoilCard(image).catch(() => undefined);
              setSoilDraft(parsed?.fallback ? undefined : parsed);
              if (!parsed || parsed.fallback)
                showToast((i18n[locale as keyof typeof i18n] ?? enI18n).card.unread, "cross");
            }}
          />
        )}
        {screen === "soil-review" && (
          <SoilCardReview
            locale={locale}
            initialValues={soilDraft}
            onBack={() => setScreen("scan")}
            onDone={(values) => {
              setSoilCard(values);
              setScreen("home");
            }}
          />
        )}
        {screen === "fields" && (
          <MyFields
            locale={locale}
            fields={fields}
            onAdd={() => addField()}
            onBack={() => setScreen("home")}
            onCheckIn={(field) => {
              setActiveField(field);
              setScreen("check-in");
            }}
          />
        )}
        {screen === "check-in" && activeField && (
          <SeasonCheckIn
            field={activeField}
            onBack={() => setScreen("fields")}
            onSubmit={(answer, note) => {
              setFields((current) =>
                current.map((field) =>
                  field.id === activeField.id
                    ? {
                        ...field,
                        checkIn: { answer, note, date: new Date().toLocaleDateString("en-IN") },
                      }
                    : field,
                ),
              );
              showToast("Saved");
            }}
            onFeedback={(outcome) => {
              void submitFeedback({
                anon_id: crypto.randomUUID(),
                crop_id: activeField.result.split(" · ")[0] || "unknown",
                outcome,
              })
                .then((result) => {
                  if (result.queued) showToast("Feedback will send when online");
                })
                .catch(() => showToast("Feedback could not be saved", "cross"));
            }}
            onSaved={() => {
              setScreen("fields");
            }}
          />
        )}
        {screen === "settings" && (
          <SettingsScreen
            dataSaver={dataSaver}
            highContrast={highContrast}
            locale={locale}
            onBack={() => setScreen("home")}
            onClear={() => {
              setBusy("Clearing saved data…");
              void clearOfflineData()
                .then(() => {
                  setFields([]);
                  localStorage.removeItem("crop-advisor-anon-id");
                  setBusy("");
                  showToast("Cleared");
                })
                .catch(() => {
                  setBusy("");
                  showToast("Could not clear offline storage", "cross");
                });
            }}
            onContrast={() => {
              setHighContrast(!highContrast);
              showToast("Saved");
            }}
            onDataSaver={() => {
              setDataSaver(!dataSaver);
              showToast("Saved");
            }}
            onHow={() => setScreen("how-it-works")}
            onLanguage={() => setScreen("language")}
            onStates={() => setScreen("system-states")}
            onTextSize={(value) => {
              setTextSize(value);
              showToast("Saved");
            }}
            onVoice={() => {
              setVoiceOn(!voiceOn);
              showToast("Saved");
            }}
            textSize={textSize}
            voiceOn={voiceOn}
          />
        )}
        {screen === "how-it-works" && (
          <HowItWorks locale={locale} onBack={() => setScreen("settings")} />
        )}
        {screen === "system-states" && (
          <SystemStates
            onBack={() => setScreen("settings")}
            onOpenFields={() => setScreen("fields")}
            onOpenLocation={() => setScreen("location")}
            onOpenQuestions={() => {
              setQuestionStart(0);
              setScreen("questions");
            }}
            onOpenSoilReview={() => setScreen("soil-review")}
          />
        )}
        {flooding && <div className={`screen-flood ${fieldColor}`} />}
        {toast && <StickerToast kind={toast.kind} message={toast.message} />}
        {busy && <ActionLoading label={busy} />}
      </main>
    </ScreenLocale.Provider>
  );
}
