import { useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { db, type SavedDocument } from "@/features/saved/db";
import { useSession } from "@/store/session";

export function SavedPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const restore = useSession((s) => s.restore);
  const [confirming, setConfirming] = useState(false);
  const saved = useQuery({
    queryKey: ["saved"],
    queryFn: () => db.documents.orderBy("savedAt").reverse().toArray(),
    networkMode: "always", // it reads this device, so it works offline
    gcTime: 0,
  });
  const date = new Intl.DateTimeFormat(`${i18n.language}-IN`, { dateStyle: "medium" });

  function open(document: SavedDocument) {
    restore(document);
    void navigate("/results");
  }

  async function remove(id?: string) {
    await (id ? db.documents.delete(id) : db.documents.clear());
    // The open explanation must no longer think it is saved
    const { savedId, setSavedId } = useSession.getState();
    if (!id || id === savedId) setSavedId(null);
    setConfirming(false);
    await saved.refetch();
  }

  return (
    <div className="flex flex-col gap-3">
      <PageHeader title={t("saved.title")}>{t("saved.note")}</PageHeader>

      {saved.isError && <p role="alert">{t("save.failed")}</p>}
      {saved.data?.length === 0 && <p>{t("saved.empty")}</p>}

      <ul className="flex flex-col gap-2">
        {saved.data?.map((document) => (
          <li key={document.id}>
            <Card className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => open(document)}
                className="min-h-11 min-w-0 flex-1 text-left"
              >
                <span
                  lang={document.explanation.analysis.lang}
                  className="block font-semibold wrap-anywhere text-navy"
                >
                  {document.title}
                </span>
                <span className="text-sm">{date.format(document.savedAt)}</span>
              </button>
              <Button
                variant="ghost"
                className="min-w-11 px-0"
                aria-label={t("common.remove", { name: document.title })}
                onClick={() => void remove(document.id)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </Card>
          </li>
        ))}
      </ul>

      {!!saved.data?.length &&
        (confirming ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-warn-bg p-3 text-warn">
            <p>{t("saved.confirm")}</p>
            <Button onClick={() => void remove()}>{t("saved.confirmYes")}</Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              {t("review.cancel")}
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)}>
            <Trash2 aria-hidden="true" />
            {t("saved.deleteAll")}
          </Button>
        ))}
    </div>
  );
}
