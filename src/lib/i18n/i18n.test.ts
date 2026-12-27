import { describe, expect, it } from "vitest";
import { enDictionary } from "./dictionaries/en";
import { viDictionary } from "./dictionaries/vi";
import { formatDateShort } from "../utils";

// Thu thập toàn bộ đường dẫn khóa lá trong từ điển để đối chiếu 1-1
function collectLeafEntries(
  obj: Record<string, unknown>,
  prefix = ""
): Array<[string, unknown]> {
  const entries: Array<[string, unknown]> = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) {
      entries.push([path, v]);
    } else if (v && typeof v === "object") {
      entries.push(...collectLeafEntries(v as Record<string, unknown>, path));
    } else {
      entries.push([path, v]);
    }
  }
  return entries.sort(([a], [b]) => a.localeCompare(b));
}

describe("i18n Dictionaries (EN <-> VI)", () => {
  it("đối xứng 100% key giữa tiếng Anh và tiếng Việt và không có chuỗi rỗng", () => {
    const enEntries = collectLeafEntries(enDictionary as unknown as Record<string, unknown>);
    const viEntries = collectLeafEntries(viDictionary as unknown as Record<string, unknown>);

    const enKeys = enEntries.map(([k]) => k);
    const viKeys = viEntries.map(([k]) => k);

    expect(viKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(250);

    for (const [key, val] of [...enEntries, ...viEntries]) {
      if (typeof val === "string") {
        expect(val.trim().length, `Chuỗi rỗng tại khóa ${key}`).toBeGreaterThan(0);
      } else if (Array.isArray(val)) {
        expect(val.length, `Mảng rỗng tại khóa ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("đủ 7 ngày trong tuần cho lịch EN và VI", () => {
    expect(enDictionary.board.calendar.weekdays).toHaveLength(7);
    expect(viDictionary.board.calendar.weekdays).toHaveLength(7);
  });

  it("formatDateShort hỗ trợ đúng định dạng theo locale EN và VI", () => {
    const sample = "2026-05-15T12:00:00.000Z";
    const enFormatted = formatDateShort(sample, "en");
    const viFormatted = formatDateShort(sample, "vi");
    expect(enFormatted).toContain("15");
    expect(viFormatted).toContain("15");
    expect(enFormatted).not.toEqual(viFormatted);
  });
});
