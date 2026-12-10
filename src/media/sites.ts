// DemirTube · Perde'nin saymadığı siteler
//
// Perde, YouTube dışında 15 dakikadan uzun oynayan her videoyu film/dizi
// adayı sayar. Sosyal ağlar ve canlı yayın platformları bu eşiği kolayca
// geçer (X'te uzun video, Kick/Twitch yayın kaydı) ama film ya da dizi
// değildir; sayfa başlığı da "Kullanıcı on X: ..." gibi TMDB'yi yanıltan
// metinler üretir. Bu alan adları ve gömülü oynatıcıları hiç kaydedilmez.
//
// Liste bilerek dar tutuldu: Vimeo, Dailymotion, ok.ru gibi sitelerde film
// ve dizi bölümü de yayınlandığı için bunlar dışarıda bırakılmadı.

import type { MediaLibrary } from "./types";

/** Alan adları; alt alan adları da eşleşir (player.kick.com, platform.twitter.com …). */
const NON_MEDIA_DOMAINS = [
  // sosyal ağlar
  "x.com", "twitter.com", "twimg.com", "instagram.com", "facebook.com", "fb.watch", "fbcdn.net",
  "tiktok.com", "reddit.com", "redd.it", "threads.net", "threads.com", "bsky.app", "linkedin.com",
  "tumblr.com", "snapchat.com", "pinterest.com", "9gag.com",
  // canlı yayın ve oyun yayını
  "kick.com", "twitch.tv", "ttvnw.net", "trovo.live", "rumble.com",
  // mesajlaşma
  "discord.com", "discordapp.com", "discordapp.net", "whatsapp.com", "telegram.org",
];

/** Bu sitede (ya da bu sitenin gömülü oynatıcısında) oynayan video Perde'ye yazılmaz. */
export function isNonMediaSite(host: string | undefined) {
  if (!host) return false;
  const clean = host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return NON_MEDIA_DOMAINS.some((domain) => clean === domain || clean.endsWith(`.${domain}`));
}

/**
 * Artık sayılmayan sitelerden daha önce yazılmış kayıtları kütüphaneden siler.
 * Yalnızca o sitelerden izlenmiş başlıklar gider; kullanıcının favorilediği,
 * puanladığı ya da başka bir sitede de izlediği başlık kalır (yalnızca o
 * sitedeki bölüm kayıtları düşer).
 */
export function purgeNonMediaSites(library: MediaLibrary): { library: MediaLibrary; changed: boolean; removed: number } {
  const badProgress = Object.values(library.progress).filter((item) => isNonMediaSite(item.site));
  const badSessions = (library.sessions ?? []).filter((session) => isNonMediaSite(session.site));
  const badDaily = Object.values(library.daily).some((sites) => Object.keys(sites).some(isNonMediaSite));
  if (!badProgress.length && !badSessions.length && !badDaily) return { library, changed: false, removed: 0 };

  const progress = Object.fromEntries(Object.entries(library.progress).filter(([, item]) => !isNonMediaSite(item.site)));
  const sessions = (library.sessions ?? []).filter((session) => !isNonMediaSite(session.site));
  const daily: MediaLibrary["daily"] = {};
  for (const [day, sites] of Object.entries(library.daily)) {
    const kept = Object.fromEntries(Object.entries(sites).filter(([site]) => !isNonMediaSite(site)));
    if (Object.keys(kept).length) daily[day] = kept;
  }

  const stillWatched = new Set(Object.values(progress).map((item) => item.titleKey));
  const affected = new Set(badProgress.map((item) => item.titleKey));
  const titles = { ...library.titles };
  let removed = 0;
  for (const key of affected) {
    const title = titles[key];
    if (!title || stillWatched.has(key) || title.favorite || title.userRating) continue;
    delete titles[key];
    removed += 1;
  }
  const resolved = Object.fromEntries(Object.entries(library.resolved).filter(([, key]) => Boolean(titles[key])));
  return { library: { ...library, titles, progress, daily, resolved, sessions }, changed: true, removed };
}
