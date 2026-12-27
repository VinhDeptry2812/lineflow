import { describe, expect, it } from "vitest";
import { enDictionary } from "./dictionaries/en";
import { viDictionary } from "./dictionaries/vi";

function collectLeafPaths(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) {
      keys.push(path);
    } else if (v && typeof v === "object") {
      keys.push(...collectLeafPaths(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("i18n Dictionaries (EN <-> VI)", () => {
  it("đối xứng 100% key giữa tiếng Anh và tiếng Việt", () => {
    const enKeys = collectLeafPaths(enDictionary as unknown as Record<string, unknown>);
    const viKeys = collectLeafPaths(viDictionary as unknown as Record<string, unknown>);
    expect(viKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(80);
  });
});
