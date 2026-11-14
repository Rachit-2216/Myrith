import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ErrorBoundary } from "./ErrorBoundary";

import { applyPreferences, readPreferences } from "./state/preferences";

applyPreferences(readPreferences());

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
} else {
  // Keep recovery independent of React when its mount point is missing.
  const recovery = document.createElement("main");
  recovery.className = "recovery-screen";
  const content = document.createElement("div");
  content.className = "recovery-content";
  const brand = document.createElement("p");
  brand.className = "brand";
  brand.textContent = "MYRITH";
  const heading = document.createElement("h1");
  heading.textContent = "Your workspace could not open.";
  const message = document.createElement("p");
  message.textContent = "Close and reopen MYRITH to try again.";
  content.append(brand, heading, message);
  recovery.append(content);
  document.body.replaceChildren(recovery);
}
