import { describe, expect, it } from "vitest";
import { findResumeCandidates, withTimestamp } from "../src/analytics/resume";
import { calculateDailyPulse } from "../src/analytics/daily-pulse";
import type { VideoRecord, WatchSession } from "../src/shared/types";

const NOW = new Date(2026, 11, 11, 22, 0, 0);
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString();

function video(partial: Partial<VideoRecord> & { videoId: string }): VideoRecord {
  return {
    title: `${partial.videoId} başlık`,
    channelName: "Kanal",
    url: `https://www.youtube.com/watch?v=${partial.videoId}`,
    durationSeconds: 40 * 60,
    topics: ["Teknoloji"],
    firstSeenAt: hoursAgo(5),
    lastSeenAt: hoursAgo(5),
    totalWatchSeconds: 1_080,
    totalActiveWatchSeconds: 1_080,
    uniqueWatchedSeconds: 1_080,
    rewatchSeconds: 0,
    uniquePlaybackSegments: [{ start: 0, end: 1_080 }],
    completionRate: 0.45,
    sessionCount: 1,
    completed: false,
    regretScore: 20,
    engagementScore: 50,
    contentType: "long_form",
    source: "tracked",
    ...partial,
  } as VideoRecord;
}

function session(videoId: string, partial: Partial<WatchSession> = {}): WatchSession {
  return {
    id: `s-${videoId}`,
    videoId,
    startedAt: hoursAgo(5),
    watchSeconds: 1_080,
    maximumPosition: 1_080,
    exitPosition: 1_080,
    pauseCount: 0,
    forwardSeekCount: 0,
    backwardSeekCount: 0,
    tabHiddenCount: 0,
    playbackSegments: [{ start: 0, end: 1_080 }],
    endedNaturally: false,
    active: false,
    ...partial,
  } as WatchSession;
}

describe("yarıda kalan videolar", () => {
  it("kaldığın yerin 5 sn öncesinden açan bağlantı üretir", () => {
    const [candidate] = findResumeCandidates([video({ videoId: "a" })], [session("a")], NOW);
    expect(candidate.resumeAtSeconds).toBe(1_075);
    expect(candidate.resumeUrl).toBe("https://www.youtube.com/watch?v=a&t=1075s");
    expect(candidate.remainingSeconds).toBe(40 * 60 - 1_075);
  });

  it("yargı bildiren ayrılma sebebini önermez, 'sonra izlerim'i öne alır", () => {
    const videos = [video({ videoId: "bad" }), video({ videoId: "later", lastSeenAt: hoursAgo(30) }), video({ videoId: "plain" })];
    const sessions = [session("bad", { leaveReason: "not_interesting" }), session("later", { leaveReason: "watch_later" }), session("plain")];
    expect(findResumeCandidates(videos, sessions, NOW).map((c) => c.videoId)).toEqual(["later", "plain"]);
  });

  it("kısa, Shorts, bitmiş, pişmanlık veren, içe aktarılmış ve eski videoları atlar", () => {
    const videos = [
      video({ videoId: "short", durationSeconds: 5 * 60 }),
      video({ videoId: "shorts", contentType: "short" }),
      video({ videoId: "done", completed: true, completionRate: 0.95 }),
      video({ videoId: "regret", regretScore: 75 }),
      video({ videoId: "imported", source: "imported" }),
      video({ videoId: "old", lastSeenAt: hoursAgo(24 * 20) }),
      video({ videoId: "barely", completionRate: 0.05 }),
    ];
    expect(findResumeCandidates(videos, videos.map((v) => session(v.videoId)), NOW)).toEqual([]);
  });

  it("şu an açık oturumu ve sonuna 3 dk'dan az kalanı önermez", () => {
    const videos = [video({ videoId: "open" }), video({ videoId: "end", durationSeconds: 20 * 60, completionRate: 0.8 })];
    const sessions = [session("open", { active: true }), session("end", { exitPosition: 20 * 60 - 100 })];
    expect(findResumeCandidates(videos, sessions, NOW)).toEqual([]);
  });

  it("varsa eski t= değerinin yerine yazar", () => {
    expect(withTimestamp("https://www.youtube.com/watch?v=a&t=10s", 90)).toBe("https://www.youtube.com/watch?v=a&t=90s");
  });

  it("günlük nabız en çok iki öneri taşır", () => {
    const videos = ["a", "b", "c"].map((id) => video({ videoId: id }));
    const pulse = calculateDailyPulse(videos, videos.map((v) => session(v.videoId)), { dailyWatchBudgetMinutes: 0 }, NOW);
    expect(pulse.resume).toHaveLength(2);
  });
});
