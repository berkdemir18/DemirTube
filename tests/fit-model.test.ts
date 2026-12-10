import { describe, expect, it } from "vitest";
import { FIT_MIN_SAMPLES, deriveFitModel, fitFeatures, isFitSample, predictFit } from "../src/analytics/fit-model";
import type { VideoRecord } from "../src/shared/types";

let clock = Date.parse("2026-09-01T10:00:00Z");
const video = (channelName: string, completionRate: number, overrides: Partial<VideoRecord> = {}): VideoRecord => {
  clock += 3_600_000;
  const at = new Date(clock).toISOString();
  return {
    videoId: `v${clock}`, title: `bölüm ${clock % 97}`, channelName, url: "https://youtube.com/watch?v=x",
    durationSeconds: 900, topics: [], firstSeenAt: at, lastSeenAt: at,
    totalWatchSeconds: 600, totalActiveWatchSeconds: 600, uniqueWatchedSeconds: 600, rewatchSeconds: 0,
    uniquePlaybackSegments: [], completionRate, sessionCount: 1, completed: completionRate > 0.9,
    regretScore: 0, engagementScore: 50, contentType: "standard", ...overrides,
  };
};
/** Sevdiği kanalı bitiriyor, diğerini başında bırakıyor. */
const history = () => Array.from({ length: 60 }, (_, i) => i % 2 ? video("Sevdiğim Kanal", 0.9) : video("Sıkıcı Kanal", 0.1));

describe("uyum modeli", () => {
  it(`${FIT_MIN_SAMPLES} uygun videodan azsa kurulmaz`, () => {
    expect(deriveFitModel(history().slice(0, FIT_MIN_SAMPLES - 1))).toBeUndefined();
  });

  it("Shorts, canlı yayın ve 30 sn altı izlemeler örnek sayılmaz", () => {
    expect(isFitSample(video("A", 1, { contentType: "short" }))).toBe(false);
    expect(isFitSample(video("A", 1, { contentType: "livestream" }))).toBe(false);
    expect(isFitSample(video("A", 1, { totalActiveWatchSeconds: 20 }))).toBe(false);
    expect(isFitSample(video("A", 1))).toBe(true);
  });

  it("bitirdiğin kanalın yeni videosu bıraktığın kanalınkinden yukarıda", () => {
    const past = history();
    const model = deriveFitModel(past)!;
    const loved = predictFit({ channelName: "Sevdiğim Kanal", durationSeconds: 900, title: "yeni bölüm" }, past, model);
    const boring = predictFit({ channelName: "Sıkıcı Kanal", durationSeconds: 900, title: "yeni bölüm" }, past, model);
    expect(loved.score).toBeGreaterThan(boring.score);
    expect(loved.estimatedCompletion).toBeGreaterThan(boring.estimatedCompletion);
    expect(loved.parts.channel).toBeGreaterThan(0);
    expect(boring.parts.channel).toBeLessThan(0);
  });

  it("puan yüzdelik dilim: 3–97 arasında, tanımadığın kanal ortalarda", () => {
    const past = history();
    const model = deriveFitModel(past)!;
    const unknown = predictFit({ channelName: "Hiç izlemediğim", durationSeconds: 900, title: "başka bir şey" }, past, model);
    expect(unknown.score).toBeGreaterThanOrEqual(3);
    expect(unknown.score).toBeLessThanOrEqual(97);
    expect(unknown.score).toBeGreaterThan(20);
    expect(unknown.score).toBeLessThan(80);
  });

  it("özellikler yalnızca verilen geçmişi kullanır (gelecek sızmaz)", () => {
    const past = history();
    const early = fitFeatures({ channelName: "Sevdiğim Kanal", durationSeconds: 900, title: "x" }, past.slice(0, 10));
    const later = fitFeatures({ channelName: "Sevdiğim Kanal", durationSeconds: 900, title: "x" }, past);
    expect(early.channelCount).toBe(5);
    expect(later.channelCount).toBe(30);
  });
});
