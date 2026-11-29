import type { RouteObject } from "react-router";

import { AppShell } from "@/components/AppShell";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PastePage } from "@/pages/PastePage";
import { ResultsPage } from "@/pages/ResultsPage";
import { ReviewPage } from "@/pages/ReviewPage";
import { SavedPage } from "@/pages/SavedPage";
import { ScanPage } from "@/pages/ScanPage";
import { UploadPage } from "@/pages/UploadPage";

// handle.step drives the progress indicator in the app shell
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "upload", element: <UploadPage />, handle: { step: "capture" } },
      { path: "scan", element: <ScanPage />, handle: { step: "capture" } },
      { path: "paste", element: <PastePage />, handle: { step: "capture" } },
      { path: "review", element: <ReviewPage />, handle: { step: "review" } },
      { path: "results", element: <ResultsPage />, handle: { step: "understand" } },
      { path: "saved", element: <SavedPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
