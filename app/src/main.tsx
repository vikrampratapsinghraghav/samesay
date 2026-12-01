// Design CSS first, in this order: fonts, tokens, base.
import "./design/fonts.css";
import "./design/tokens.css";
import "./design/base.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HomeScreen } from "./screens/home-screen.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element in index.html");

createRoot(root).render(
  <StrictMode>
    <HomeScreen />
  </StrictMode>,
);
