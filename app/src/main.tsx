// Design CSS first, in this order: fonts, tokens, base.
import "./design/fonts.css";
import "./design/tokens.css";
import "./design/base.css";
import { Capacitor } from "@capacitor/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";
import { markPlatform } from "./design/type-scale.ts";
import { watchKeyboard } from "./lib/keyboard.ts";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element in index.html");

markPlatform(Capacitor.getPlatform());
watchKeyboard();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
