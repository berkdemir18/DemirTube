import { describe, expect, it } from "vitest";
import { demirLine } from "../src/demir/lines";
import { scoreMood } from "../src/demir/assets";

const noon = new Date("2026-10-03T12:00:00");

describe("demirLine", () => {
  it("izleme yoksa övüyor", () => {
    expect(demirLine({ activeSeconds: 0, budgetMinutes: 90, budgetPercent: 0, now: noon })).toBe("Bugün daha açmadın bile. Aferin.");
  });

  it("gece yarısından sonra her şeyden önce saati söylüyor", () => {
    const line = demirLine({ activeSeconds: 3600, budgetMinutes: 30, budgetPercent: 200, now: new Date("2026-10-03T02:15:00") });
    expect(line).toContain("Saat 2");
  });

  it("bütçe aşımında aşan dakikayı söylüyor", () => {
    expect(demirLine({ activeSeconds: 100 * 60, budgetMinutes: 90, budgetPercent: 111, now: noon })).toBe("Bütçeyi 10 dk aştın. Ben bir şey demiyorum.");
  });

  it("sınıra yaklaşınca kalan dakikayı söylüyor", () => {
    expect(demirLine({ activeSeconds: 80 * 60, budgetMinutes: 90, budgetPercent: 89, now: noon })).toContain("10 dk kaldı");
  });

  it("bütçe kapalıyken bütçeden bahsetmiyor", () => {
    const line = demirLine({ activeSeconds: 200 * 60, budgetMinutes: 0, budgetPercent: 0, topTopic: "Formula 1", now: noon });
    expect(line).toBe("Bugün Formula 1 günü. 200 dk, idare eder.");
  });

  it("Shorts ağırlıklı günü yakalıyor", () => {
    expect(demirLine({ activeSeconds: 30 * 60, budgetMinutes: 0, budgetPercent: 0, shortsPercent: 72, now: noon })).toContain("%72'i Shorts");
  });
});

describe("scoreMood", () => {
  it("puana göre yüz seçiyor", () => {
    expect(scoreMood(82, false).mood).toBe("sirit");
    expect(scoreMood(50, false).mood).toBe("bezgin");
    expect(scoreMood(20, false).mood).toBe("bu-ne");
    expect(scoreMood(null, false).mood).toBe("supheli");
    expect(scoreMood(80, true).mood).toBe("kizgin");
  });
});
