import { describe, expect, it } from "vitest";

import { resources } from "@/i18n";

function flatten(node: object, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[`${prefix}${key}`, value] as [string, string]]
      : flatten(value as object, `${prefix}${key}.`),
  );
}

const placeholders = (text: string) => (text.match(/{{.*?}}/g) ?? []).sort();

describe("translations", () => {
  const english = new Map(flatten(resources.en.translation));

  it.each(["kn", "hi"] as const)("%s has every string with the same placeholders", (lang) => {
    const other = new Map(flatten(resources[lang].translation));

    expect([...other.keys()].sort()).toEqual([...english.keys()].sort());
    for (const [key, text] of other) {
      expect(text.trim(), key).not.toBe("");
      expect(placeholders(text), key).toEqual(placeholders(english.get(key)!));
    }
  });
});
