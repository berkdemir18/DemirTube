// DemirTube · yarıda kalan videolar
//
// Perde'de film/dizi için "devam et" rafı vardı, YouTube'un kendisinde yoktu:
// 40 dakikalık bir videonun 18. dakikasında kapatıp ertesi gün kaldığın yeri
// hatırlamak sana kalıyordu. Bu modül, geçmişten "geri dönmeye değer" yarım
// videoları seçer ve kaldığın saniyeyi verir; popup bunu `&t=` bağlantısına çevirir.
//
// Neyi BİLEREK önermez:
// - Kısa videolar, Shorts, canlı yayın ve müzik: yarıda bırakmak normal.
// - Pişmanlık puanı yüksek videolar: muhtemelen beğenmediğin için kapattın.
// - Ayrılma sebebi "ilgimi çekmedi", "yanıltıcı başlık", "cevabı buldum" gibi
//   bir yargı olan videolar. "Sonra izlerim" ve "vaktim yoktu" ise öne alınır.
// - YouTube geçmişinden içe aktarılmış kayıtlar: oturumları yok, konum bilinmiyor.
// - İki haftadan eski yarımlar: o noktada artık "yarıda kalan" değil "vazgeçilen".
import type { LeaveReason, VideoRecord, WatchSession } from "../shared/types";

export type ResumeCandidate = {
  videoId: string;
  title: string;
  channelName: string;
  /** Kaldığın saniyeden açan bağlantı. */
  resumeUrl: string;
  resumeAtSeconds: number;
  remainingSeconds: number;
  completionPercent: number;
  lastSeenAt: string;
  thumbnailUrl?: string;
  /** Kullanıcı ayrılırken açıkça "sonra izlerim / vaktim yoktu" dediyse. */
  markedForLater: boolean;
};

const MIN_DURATION_SECONDS = 8 * 60;
const MAX_AGE_DAYS = 14;
const SKIPPED_TYPES = new Set(["short", "livestream", "music"]);
const LATER_REASONS = new Set<LeaveReason>(["watch_later", "no_time"]);
const VERDICT_REASONS = new Set<LeaveReason>([
  "misleading_title", "too_long", "repetitive", "not_interesting", "presentation", "accidental", "answer_found", "already_knew",
]);

/** YouTube izleme adresine `t=` ekler; varsa eskisinin yerine yazar. */
export function withTimestamp(url: string, seconds: number) {
  const t = Math.max(0, Math.floor(seconds));
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("t", `${t}s`);
    return parsed.toString();
  } catch {
    return url;
  }
}

export function findResumeCandidates(
  videos: VideoRecord[],
  sessions: WatchSession[],
  now = new Date(),
  limit = 3
): ResumeCandidate[] {
  const latestSession = new Map<string, WatchSession>();
  for (const session of sessions) {
    const previous = latestSession.get(session.videoId);
    if (!previous || session.startedAt > previous.startedAt) latestSession.set(session.videoId, session);
  }
  const oldest = now.getTime() - MAX_AGE_DAYS * 86_400_000;

  const candidates: ResumeCandidate[] = [];
  for (const video of videos) {
    if (video.source === "imported" || video.excludedFromAnalytics || video.completed) continue;
    if (SKIPPED_TYPES.has(video.contentType)) continue;
    if (!video.durationSeconds || video.durationSeconds < MIN_DURATION_SECONDS) continue;
    if (video.completionRate < 0.1 || video.completionRate > 0.85) continue;
    if (video.regretScore >= 60) continue;
    const seenAt = new Date(video.lastSeenAt).getTime();
    if (!Number.isFinite(seenAt) || seenAt < oldest || seenAt > now.getTime() + 60_000) continue;

    const session = latestSession.get(video.videoId);
    // Süren oturum (şu an açık sekme) yarıda kalmış sayılmaz.
    if (!session || session.active) continue;
    if (session.leaveReason && VERDICT_REASONS.has(session.leaveReason)) continue;

    const position = session.exitPosition ?? session.maximumPosition;
    if (!Number.isFinite(position) || position < 60) continue;
    // Birkaç saniye geri sar: kaldığın cümlenin başını da duy.
    const resumeAt = Math.max(0, Math.floor(position) - 5);
    const remaining = Math.round(video.durationSeconds - resumeAt);
    if (remaining < 3 * 60) continue;

    candidates.push({
      videoId: video.videoId,
      title: video.title,
      channelName: video.channelName,
      resumeUrl: withTimestamp(video.url, resumeAt),
      resumeAtSeconds: resumeAt,
      remainingSeconds: remaining,
      completionPercent: Math.round(Math.min(1, resumeAt / video.durationSeconds) * 100),
      lastSeenAt: video.lastSeenAt,
      thumbnailUrl: video.thumbnailUrl,
      markedForLater: Boolean(session.leaveReason && LATER_REASONS.has(session.leaveReason)),
    });
  }

  return candidates
    .toSorted((a, b) => Number(b.markedForLater) - Number(a.markedForLater) || b.lastSeenAt.localeCompare(a.lastSeenAt))
    .slice(0, limit);
}
