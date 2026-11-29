import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

function subscribe(changed: () => void) {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
}

export function OfflineNotice() {
  const { t } = useTranslation();
  const online = useSyncExternalStore(subscribe, () => navigator.onLine);
  if (online) return null;

  return (
    <p role="status" className="flex gap-2 bg-warn-bg p-3 text-warn print:hidden">
      <WifiOff aria-hidden="true" className="mt-1 size-5 shrink-0" />
      {t("offline")}
    </p>
  );
}
