import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans-devanagari/400.css";
import "@fontsource/ibm-plex-sans-devanagari/600.css";
import "@fontsource/ibm-plex-sans-devanagari/700.css";
import "@fontsource/noto-sans-kannada/400.css";
import "@fontsource/noto-sans-kannada/600.css";
import "@fontsource/noto-sans-kannada/700.css";
import "@fontsource/space-grotesk/700.css";
import "./styles/index.css";
import "./i18n";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import { routes } from "./routes";
import { usePreferences } from "./store/preferences";

// Only when the person has asked for saved explanations to expire
// ?demo=1 turns demo mode on, ?demo=0 off, for presenting from a link
const demo = new URLSearchParams(window.location.search).get("demo");
if (demo === "1" || demo === "0") usePreferences.getState().set({ demoMode: demo === "1" });

const { keepDays } = usePreferences.getState();
if (keepDays > 0) {
  void import("./features/settings/data")
    .then((data) => data.deleteExpired(keepDays))
    .catch(() => {});
}

const queryClient = new QueryClient();
const router = createBrowserRouter(routes);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
