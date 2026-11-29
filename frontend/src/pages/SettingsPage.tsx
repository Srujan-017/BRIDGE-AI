import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { deleteEverything } from "@/features/settings/data";
import { SPEEDS } from "@/features/voice/speech";
import { TEXT_SCALES, usePreferences } from "@/store/preferences";

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        className="mt-1 size-5 shrink-0 accent-navy"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="block font-semibold text-navy">{label}</span>
        {hint && <span className="block text-sm">{hint}</span>}
      </span>
    </label>
  );
}

function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <label className="flex flex-col gap-1 font-semibold text-navy">
      {label}
      <select
        value={value}
        onChange={(event) =>
          onChange(options.find(([o]) => String(o) === event.target.value)![0])
        }
        className="min-h-11 rounded-xl border-2 border-border bg-background px-3 font-normal"
      >
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const prefs = usePreferences();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const percent = new Intl.NumberFormat(i18n.language, { style: "percent" });

  async function remove() {
    await deleteEverything();
    queryClient.clear();
    setConfirming(false);
    setDeleted(true);
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("settings.title")} />

      <Choice
        label={t("settings.textSize")}
        value={prefs.textScale}
        options={TEXT_SCALES.map((scale) => [scale, percent.format(scale)])}
        onChange={(textScale) => prefs.set({ textScale })}
      />
      <Toggle
        label={t("settings.contrast")}
        checked={prefs.highContrast}
        onChange={(highContrast) => prefs.set({ highContrast })}
      />
      <Choice
        label={t("level.label")}
        value={prefs.readingLevel}
        options={[
          ["simple", t("level.simple")],
          ["very_simple", t("level.very_simple")],
        ]}
        onChange={(readingLevel) => prefs.set({ readingLevel })}
      />
      <Choice
        label={t("settings.voiceSpeed")}
        value={prefs.voiceSpeed}
        options={SPEEDS.map((speed) => [speed, `${speed}×`])}
        onChange={(voiceSpeed) => prefs.set({ voiceSpeed })}
      />
      <Toggle
        label={t("settings.mask")}
        hint={t("settings.maskHint")}
        checked={prefs.maskPersonal}
        onChange={(maskPersonal) => prefs.set({ maskPersonal })}
      />
      <Toggle
        label={t("settings.expire")}
        checked={prefs.keepDays > 0}
        onChange={(expire) => prefs.set({ keepDays: expire ? 30 : 0 })}
      />

      <Toggle
        label={t("demo.setting")}
        checked={prefs.demoMode}
        onChange={(demoMode) => prefs.set({ demoMode })}
      />

      <Link to="/privacy" className="flex min-h-11 items-center font-semibold text-blue-text">
        {t("privacy.title")}
      </Link>

      {confirming ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-warn-bg p-3 text-warn">
          <p>{t("settings.confirm")}</p>
          <Button onClick={() => void remove()}>{t("settings.confirmYes")}</Button>
          <Button variant="outline" onClick={() => setConfirming(false)}>
            {t("review.cancel")}
          </Button>
        </div>
      ) : (
        <Button
          variant="outline"
          onClick={() => {
            setDeleted(false);
            setConfirming(true);
          }}
        >
          <Trash2 aria-hidden="true" />
          {t("settings.deleteAll")}
        </Button>
      )}
      <p role="status" className="empty:hidden">
        {deleted ? t("settings.deleted") : ""}
      </p>
    </div>
  );
}
