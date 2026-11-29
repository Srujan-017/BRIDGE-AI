/** Everything the app keeps on this device, and how to remove it. */
import { db } from "@/features/saved/db";
import { useSpeech } from "@/features/voice/speech";
import { usePreferences } from "@/store/preferences";
import { useSession } from "@/store/session";

const DAY = 86_400_000;

export async function deleteExpired(keepDays: number, now = Date.now()) {
  if (keepDays > 0) {
    await db.documents.where("savedAt").below(now - keepDays * DAY).delete();
  }
}

/** Saved explanations, settings and the stored copy of the app itself. */
export async function deleteEverything() {
  useSpeech.getState().stop();
  useSession.getState().reset();
  await db.documents.clear();
  usePreferences.getState().restoreDefaults();
  usePreferences.persist.clearStorage();
  if ("caches" in window) {
    for (const name of await caches.keys()) await caches.delete(name);
  }
  const workers = await navigator.serviceWorker?.getRegistrations();
  for (const worker of workers ?? []) await worker.unregister();
}
