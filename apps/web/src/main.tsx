import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { analytics } from "./lib/analytics";
import { installErrorTracking } from "./lib/errorTracking";
import "./styles.css";

installErrorTracking(window, (name, props) => analytics.track(name, props));

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("#root not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
