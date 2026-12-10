import { describe, expect, it } from "vitest";
import { createDerivedCache, createResponseCache, invalidationScope } from "../src/background/response-cache";
import { mergeWatchlists } from "../src/cloud/merge-lists";
import type { ArchivedWatchlistItem, WatchlistItem } from "../src/shared/types";

describe("yanıt önbelleği", () => {
  it("taşınca tamamını değil en eski kaydı atar", () => {
    const cache = createResponseCache({ ttlMs: 30_000, maxEntries: 3 });
    cache.set("dec:a", 1);
    cache.set("dec:b", 2);
    cache.set("dec:c", 3);
    cache.set("dec:d", 4);
    expect(cache.get("dec:a")).toBeUndefined();
    expect(cache.get("dec:b")).toBe(2);
    expect(cache.get("dec:d")).toBe(4);
    expect(cache.size).toBe(3);
  });

  it("süresi dolan kaydı vermez", () => {
    let now = 0;
    const cache = createResponseCache({ ttlMs: 1_000, maxEntries: 10, now: () => now });
    cache.set("ctx:a", "x");
    now = 999;
    expect(cache.get("ctx:a")).toBe("x");
    now = 1_001;
    expect(cache.get("ctx:a")).toBeUndefined();
  });

  it("clearVideo yalnızca o videonun yanıtlarını düşürür", () => {
    const cache = createResponseCache({ ttlMs: 30_000, maxEntries: 10 });
    cache.set("ctx:abc", 1);
    cache.set("dec:abc", 2);
    cache.set("rec:abc", 3);
    cache.set("dec:abcd", 4);
    cache.set("dec:xyz", 5);
    cache.clearVideo("abc");
    expect(cache.get("ctx:abc")).toBeUndefined();
    expect(cache.get("dec:abc")).toBeUndefined();
    expect(cache.get("rec:abc")).toBeUndefined();
    expect(cache.get("dec:abcd")).toBe(4);
    expect(cache.get("dec:xyz")).toBe(5);
  });
});

describe("model önbelleği", () => {
  it("geçersiz kılınana ya da yaşı dolana kadar bir kez kurar", () => {
    let now = 0;
    let builds = 0;
    const cache = createDerivedCache<number>({ maxAgeMs: 600_000, now: () => now });
    const build = () => ++builds;
    expect(cache.get(build)).toBe(1);
    now = 300_000;
    expect(cache.get(build)).toBe(1);
    cache.invalidate();
    expect(cache.get(build)).toBe(2);
    now = 300_000 + 600_001;
    expect(cache.get(build)).toBe(3);
  });
});

describe("geçersiz kılma kapsamı", () => {
  it("süren oturumun 5 sn'lik ara kaydı modeli silmez, yalnızca o videoyu", () => {
    expect(invalidationScope({ type: "SAVE_SESSION", session: { active: true, videoId: "v1" } }))
      .toEqual({ kind: "video", videoId: "v1" });
  });

  it("biten oturum ve diğer yazımlar her şeyi yeniler", () => {
    expect(invalidationScope({ type: "SAVE_SESSION", session: { active: false, videoId: "v1" } })).toEqual({ kind: "all" });
    expect(invalidationScope({ type: "SAVE_FEEDBACK" })).toEqual({ kind: "all" });
  });

  it("YouTube geçmişi içe aktarımı modeli yeniler", () => {
    expect(invalidationScope({ type: "IMPORT_WATCH_HISTORY" })).toEqual({ kind: "all" });
  });

  it("okuma mesajları hiçbir şeye dokunmaz", () => {
    expect(invalidationScope({ type: "GET_FEED_DECISIONS" })).toEqual({ kind: "none" });
  });
});

describe("izleme listesi senkronu", () => {
  const item = (videoId: string, addedAt: string, updatedAt?: string) =>
    ({ videoId, title: videoId, channelName: "K", url: `https://www.youtube.com/watch?v=${videoId}`, addedAt, updatedAt }) as WatchlistItem;
  const archived = (videoId: string, removedAt: string) =>
    ({ ...item(videoId, "2026-12-01T10:00:00.000Z"), removedAt }) as ArchivedWatchlistItem;

  it("bu cihazda çıkarılan video buluttaki eski kopyadan geri gelmez", () => {
    const merged = mergeWatchlists(
      { watchlist: [], archive: [archived("a", "2026-12-05T10:00:00.000Z")] },
      { watchlist: [item("a", "2026-12-01T10:00:00.000Z")], archive: [] }
    );
    expect(merged.watchlist).toEqual([]);
    expect(merged.watchlistArchive.map((entry) => entry.videoId)).toEqual(["a"]);
  });

  it("diğer cihazda çıkarılan video bu cihazdan da düşer", () => {
    const merged = mergeWatchlists(
      { watchlist: [item("a", "2026-12-01T10:00:00.000Z"), item("b", "2026-12-02T10:00:00.000Z")], archive: [] },
      { watchlist: [item("b", "2026-12-02T10:00:00.000Z")], archive: [archived("a", "2026-12-05T10:00:00.000Z")] }
    );
    expect(merged.watchlist.map((entry) => entry.videoId)).toEqual(["b"]);
  });

  it("çıkarıldıktan sonra yeniden eklenen video kalır", () => {
    const merged = mergeWatchlists(
      { watchlist: [item("a", "2026-12-07T10:00:00.000Z")], archive: [archived("a", "2026-12-05T10:00:00.000Z")] },
      { watchlist: [], archive: [] }
    );
    expect(merged.watchlist.map((entry) => entry.videoId)).toEqual(["a"]);
  });
});
