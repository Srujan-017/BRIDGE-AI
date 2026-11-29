import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

const STEPS = ["capture", "review", "understand", "act"] as const;

export type Step = (typeof STEPS)[number];

export function StepIndicator({ current }: { current: Step }) {
  const { t } = useTranslation();
  const currentIndex = STEPS.indexOf(current);

  return (
    <nav aria-label={t("steps.label")} className="mb-4">
      <ol className="flex items-center justify-between gap-2 text-sm">
        {STEPS.map((step, index) => (
          <li
            key={step}
            aria-current={step === current ? "step" : undefined}
            className="flex items-center gap-1.5"
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full font-semibold",
                index < currentIndex && "bg-teal text-navy",
                index === currentIndex && "bg-navy text-white",
                index > currentIndex && "border border-border text-navy",
              )}
            >
              {index < currentIndex ? <Check className="size-4" /> : index + 1}
            </span>
            {/* On narrow screens only the current step shows its name */}
            <span className={step === current ? "font-semibold text-navy" : "sr-only sm:not-sr-only"}>
              {t(`steps.${step}`)}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
