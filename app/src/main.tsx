import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HomeScreen } from "./screens/home-screen.tsx";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element in index.html");

createRoot(root).render(
  <StrictMode>
    <HomeScreen />
  </StrictMode>,
);
