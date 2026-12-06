import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import "@fontsource-variable/anek-latin";
import "@fontsource-variable/anek-kannada";
import "@fontsource-variable/anek-devanagari";
import "@fontsource-variable/anek-telugu";
import "@fontsource-variable/anek-tamil";
import "@fontsource-variable/anek-malayalam";
import "@fontsource-variable/anek-gujarati";
import "@fontsource-variable/anek-gurmukhi";
import "@fontsource-variable/anek-odia";
import "@fontsource-variable/anek-bangla";
import "@fontsource-variable/noto-sans";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if ("serviceWorker" in navigator)
  window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js"));
