// DemirTube · service worker önbellekleri
//
// İki ayrı önbellek var, çünkü ömürleri ve maliyetleri çok farklı:
//
// 1. Yanıt önbelleği (ctx:/rec:/dec:): ucuz, video başına, 30 sn yaşar.
// 2. Model önbelleği (kişisel model + konu hafızası): tüm geçmişten türetilir,
//    en pahalı adımdır (400 kayıtta ~270 ms, geçmiş büyüdükçe artar).
//
// Eskiden ikisi aynı Map'teydi ve bu iki şekilde patlıyordu:
// - İzleme sırasında tracker her 5 saniyede SAVE_SESSION yolluyor ve her yazım
//   önbelleğin tamamını siliyordu. İzleme sayfasındaki keşfet taraması da
//   GET_FEED_DECISIONS istediği için model video boyunca ~5 sn'de bir baştan
//   türetiliyordu: sonucu değişmeyen ağır bir hesap, service worker'ı meşgul eder.
// - Keşfet her taramada 40 kart için dec: kaydı yazıyor; 200 kayıt dolunca
//   Map tamamen temizleniyor, modeli de beraberinde götürüyordu.
//
// Şimdi: süren bir oturumun ara kaydı yalnızca O videonun yanıtlarını düşürür,
// model kalır (izlenen video zaten kendi tahmininde modeli kullanmıyor).
// Oturum bitince ya da başka bir veri yazımında model de yenilenir. Taşmada en
// eski yanıt atılır, model hiç atılmaz.

export type ResponseCache = ReturnType<typeof createResponseCache>;

export function createResponseCache(options: { ttlMs: number; maxEntries: number; now?: () => number }) {
  const now = options.now ?? Date.now;
  const entries = new Map<string, { expiresAt: number; value: unknown }>();

  return {
    get<T>(key: string): T | undefined {
      const entry = entries.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt < now()) {
        entries.delete(key);
        return undefined;
      }
      return entry.value as T;
    },
    set(key: string, value: unknown) {
      // Yeniden yazılan anahtar sona taşınsın: Map ekleme sırasını korur, en
      // eski kayıt hep baştadır.
      entries.delete(key);
      while (entries.size >= options.maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        entries.delete(oldest);
      }
      entries.set(key, { expiresAt: now() + options.ttlMs, value });
    },
    /** Tek bir videoya ait bütün yanıtları düşürür (ctx:, rec:, dec: …). */
    clearVideo(videoId: string) {
      for (const key of [...entries.keys()]) {
        if (key.slice(key.indexOf(":") + 1) === videoId) entries.delete(key);
      }
    },
    clear() { entries.clear(); },
    get size() { return entries.size; },
  };
}

/**
 * Pahalı, geçmişin tamamından türetilen değerler için tek slotluk önbellek.
 * Veri yazımı onu `invalidate` ile düşürür; yine de bir yazım kaçarsa (ör.
 * sekme kapanırken son kayıt gelmediyse) `maxAgeMs` sonra kendiliğinden yenilenir.
 */
export function createDerivedCache<T>(options: { maxAgeMs: number; now?: () => number }) {
  const now = options.now ?? Date.now;
  let slot: { value: T; builtAt: number } | undefined;
  return {
    get(build: () => T): T {
      if (slot && now() - slot.builtAt <= options.maxAgeMs) return slot.value;
      const value = build();
      slot = { value, builtAt: now() };
      return value;
    },
    invalidate() { slot = undefined; },
    get warm() { return slot !== undefined && now() - slot.builtAt <= options.maxAgeMs; },
  };
}

/** Veri yazan mesajlar. Bunlardan biri gelince model de yenilenmeli. */
export const DATA_WRITING_MESSAGES = new Set([
  "SET_SETTINGS", "SAVE_SESSION", "SAVE_FEEDBACK", "RESET_FEEDBACK", "SET_LEAVE_REASON", "DELETE_VIDEO",
  "CLEAR_DATA", "IMPORT_DATA", "IMPORT_DATA_V2", "PUT_CUSTOM_TOPIC", "DELETE_CUSTOM_TOPIC",
  "PUT_KEYWORD_RULES", "RECLASSIFY_TOPICS", "REBUILD_SUMMARIES", "REMOVE_ORPHANS", "FINALIZE_STALE",
  // YouTube geçmişinden içe aktarma yeni video kaydı yazar; eskiden listede
  // yoktu ve içe aktarılan kanıt model önbelleği dolana kadar görünmüyordu.
  "IMPORT_WATCH_HISTORY",
]);

export type InvalidationScope = { kind: "none" } | { kind: "all" } | { kind: "video"; videoId: string };

/**
 * Bir mesajın hangi önbellekleri geçersiz kıldığını söyler.
 * Süren oturumun ara kaydı (session.active) yalnızca o videoyu etkiler.
 */
export function invalidationScope(message: { type: string; session?: { active?: boolean; videoId?: string } }): InvalidationScope {
  if (!DATA_WRITING_MESSAGES.has(message.type)) return { kind: "none" };
  if (message.type === "SAVE_SESSION" && message.session?.active && message.session.videoId) {
    return { kind: "video", videoId: message.session.videoId };
  }
  return { kind: "all" };
}
