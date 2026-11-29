import type { RouteObject } from "react-router";

import { AppShell } from "@/components/AppShell";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PastePage } from "@/pages/PastePage";
import { ReviewPage } from "@/pages/ReviewPage";
import { UploadPage } from "@/pages/UploadPage";

// handle.step drives the progress indicator in the app shell
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <AppShell />,
    // Shown for the instant before a screen that loads on demand arrives
    HydrateFallback: () => null,
    children: [
      { index: true, element: <HomePage /> },
      { path: "upload", element: <UploadPage />, handle: { step: "capture" } },
      {
        path: "scan",
        lazy: async () => ({ Component: (await import("@/pages/ScanPage")).ScanPage }),
        handle: { step: "capture" },
      },
      { path: "paste", element: <PastePage />, handle: { step: "capture" } },
      { path: "review", element: <ReviewPage />, handle: { step: "review" } },
      {
        path: "results",
        lazy: async () => ({ Component: (await import("@/pages/ResultsPage")).ResultsPage }),
        handle: { step: "understand" },
      },
      { path: "saved", lazy: async () => ({ Component: (await import("@/pages/SavedPage")).SavedPage }) },
      {
        path: "settings",
        lazy: async () => ({ Component: (await import("@/pages/SettingsPage")).SettingsPage }),
      },
      {
        path: "privacy",
        lazy: async () => ({ Component: (await import("@/pages/PrivacyPage")).PrivacyPage }),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
