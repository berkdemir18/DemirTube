import { describe, expect, it } from "vitest";
import { applyProgress } from "../src/media/library";
import { isNonMediaSite, purgeNonMediaSites } from "../src/media/sites";
import { emptyLibrary, type MediaLibrary, type MediaProgressReport, type MediaTitle } from "../src/media/types";

const now = "2026-09-20T21:00:00.000Z";

function title(key: string, name: string, extra: Partial<MediaTitle> = {}): MediaTitle {
  return { key, kind: "unknown", name, favorite: false, addedAt: now, updatedAt: now, ...extra };
}

function watch(library: MediaLibrary, media: MediaTitle, site: string, episode = 0): MediaLibrary {
  const report: MediaProgressReport = {
    documentTitle: media.name, pageUrl: `https://${site}/izle`, site,
    position: 1200, duration: 3600, watchedDelta: 600, reportedAt: now,
  };
  return applyProgress(library, report, { query: media.name, kind: media.kind, season: episode ? 1 : undefined, episode: episode || undefined }, media);
}

describe("isNonMediaSite", () => {
  it("X, Kick ve Twitch'i alt alan adları ve gömülü oynatıcılarıyla birlikte tanır", () => {
    for (const host of ["x.com", "www.x.com", "twitter.com", "mobile.twitter.com", "platform.twitter.com", "video.twimg.com", "kick.com", "player.kick.com", "www.twitch.tv", "player.twitch.tv", "clips.twitch.tv"]) {
      expect(isNonMediaSite(host), host).toBe(true);
    }
  });

  it("film ve dizi sitelerini, benzer biten adları da yanlışlıkla engellemez", () => {
    for (const host of ["www.netflix.com", "www.primevideo.com", "play.max.com", "www.disneyplus.com", "dizisitesi.example", "vimeo.com", "www.dailymotion.com", "box.com", "kickstarter.com", "", undefined]) {
      expect(isNonMediaSite(host), String(host)).toBe(false);
    }
  });
});

describe("purgeNonMediaSites", () => {
  const loki = title("tmdb:tv:84958", "Loki", { kind: "tv", tmdbId: 84958 });
  const stream = title("raw:elraenn yayini", "Elraenn yayını");
  const tweet = title("raw:jahrein on x", "Jahrein on X");
  const liked = title("raw:kick film gecesi", "Kick film gecesi", { userRating: "liked" });

  function library() {
    let lib = emptyLibrary();
    lib = watch(lib, loki, "dizisitesi.example", 4);
    lib = watch(lib, stream, "kick.com");
    lib = watch(lib, tweet, "x.com");
    lib = watch(lib, liked, "kick.com");
    return { ...lib, resolved: { "loki|": loki.key, "elraenn yayini|": stream.key, "jahrein on x|": tweet.key, "kick film gecesi|": liked.key } };
  }

  it("X ve Kick'ten gelen kayıtları, günlük süreleri ve oturumları siler; diziye dokunmaz", () => {
    const { library: clean, changed, removed } = purgeNonMediaSites(library());
    expect(changed).toBe(true);
    expect(removed).toBe(2);
    expect(Object.keys(clean.titles).sort()).toEqual([liked.key, loki.key].sort());
    expect(Object.values(clean.progress).map((item) => item.site)).toEqual(["dizisitesi.example"]);
    expect(Object.values(clean.daily).flatMap((sites) => Object.keys(sites))).toEqual(["dizisitesi.example"]);
    expect((clean.sessions ?? []).every((session) => session.site === "dizisitesi.example")).toBe(true);
    expect(clean.resolved).toEqual({ "loki|": loki.key, "kick film gecesi|": liked.key });
  });

  it("puanlanmış ya da favori başlığı korur, yalnızca yanlış sitedeki izleme kaydı gider", () => {
    const { library: clean } = purgeNonMediaSites(library());
    expect(clean.titles[liked.key]?.userRating).toBe("liked");
    expect(Object.values(clean.progress).some((item) => item.titleKey === liked.key)).toBe(false);
  });

  it("temiz kütüphaneyi olduğu gibi döndürür, gereksiz yazma tetiklemez", () => {
    const lib = watch(emptyLibrary(), loki, "www.netflix.com", 1);
    const result = purgeNonMediaSites(lib);
    expect(result.changed).toBe(false);
    expect(result.library).toBe(lib);
  });
});
