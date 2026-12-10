import { isExtensionContextInvalidated, onStorageChanged, sendMessage } from "../shared/messages";
import type { FeedRuntimeStatus, Settings, VideoDecision, VideoMetadata } from "../shared/types";
import { classifyTopics } from "../analytics/topic-classifier";
import { classifyContentType } from "../analytics/content-type";
import { normalizeChannelName, UNKNOWN_CHANNEL } from "../shared/utils";
import { pageTokens } from "./ui-tokens";

interface Candidate {
  card: HTMLElement;
  mount: HTMLElement;
  metadata: VideoMetadata;
}

let openDetail: HTMLElement | undefined;
let feedInstanceSequence = 0;
/** Normal yeniden tarama gecikmesi ve hata sonrası geri çekilmenin tabanı. */
const RETRY_BASE_MS = 250;
/** Geri çekilmenin üst sınırı; arka uç kalıcı arızalıyken boşa tarama yapmayalım. */
const MAX_RETRY_MS = 30_000;
/** Bu kadar art arda hatadan sonra iskelet basmayı bırakırız (kart zıplamasın). */
const FAILURES_BEFORE_QUIET = 3;

/** Tek taramada puanlanan en fazla kart; arka uç isteği de bu sayıyla sınırlı. */
const MAX_CARDS_PER_SCAN = 20;

/** Boş geçen taramalardan sonra seyrekleşen düzenli tarama aralığı. */
const PERIODIC_BASE_MS = 5_000;
const PERIODIC_MAX_MS = 40_000;

/**
 * Oynatıcı ağacı. İzleme sırasında DOM değişikliklerinin neredeyse tamamı
 * buradan gelir ve hiçbiri yeni bir video kartı üretmez.
 */
const PLAYER_SELECTOR = "#movie_player, ytd-player, .html5-video-player, #player-container, #ytp-caption-window-container";

const CARD_SELECTOR = "ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, yt-lockup-view-model, ytd-reel-item-renderer";

function closeOpenDetail() {
  if (!openDetail) return;
  openDetail.hidden = true;
  openDetail.parentElement?.classList.remove("detail-open");
  openDetail.closest("ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, yt-lockup-view-model")?.classList.remove("demirtube-card-elevated");
  openDetail = undefined;
}

// ── DOM Arama ve Filtreleme ──────────────────────────────────────────────────

function findCardAnchor(card: HTMLElement): HTMLElement | null {
  return (
    card.querySelector<HTMLElement>(".ytLockupMetadataViewModelTextContainer") ||
    card.querySelector<HTMLElement>(".yt-lockup-metadata-view-model__metadata") ||
    card.querySelector<HTMLElement>(".ytContentMetadataViewModelMetadata") ||
    card.querySelector<HTMLElement>("#meta") ||
    card.querySelector<HTMLElement>("#details") ||
    card.querySelector<HTMLElement>(".details") ||
    card.querySelector<HTMLElement>("#metadata-line")
  );
}

/**
 * Kanal adı önce kanal bağlantısından okunur. Metadata satırına düşülürse satır
 * "Kanal Adı • 12 B görüntüleme • 3 gün önce" biçiminde gelebildiği için yalnızca
 * ilk parça alınır: izleme sayfasındaki adla birebir aynı metin üretilmezse
 * kanal geçmişi eşleşmiyor ve puan iki tarafta ayrışıyordu.
 */
function readCardChannelName(card: HTMLElement): string {
  const links = card.querySelectorAll<HTMLAnchorElement>(
    '#channel-name a, .ytd-channel-name a, a[href*="/@"], a[href*="/channel/"]'
  );
  for (const link of links) {
    const name = normalizeChannelName(link.textContent ?? "");
    if (name) return name;
  }
  const row = card.querySelector<HTMLElement>(
    ".ytContentMetadataViewModelMetadataRow, .yt-content-metadata-view-model__metadata-row, #channel-name, #byline, .ytd-channel-name"
  );
  return normalizeChannelName(row?.textContent ?? "") || UNKNOWN_CHANNEL;
}

function extractMetadataFromCard(card: HTMLElement): VideoMetadata | null {
  const link = card.querySelector<HTMLAnchorElement>(
    'a#video-title-link, a#video-title, a.ytLockupMetadataViewModelTitle, a.yt-lockup-metadata-view-model__title, a.yt-simple-endpoint[href*="/watch?v="], a[href*="/watch?v="], a[href^="/shorts/"]'
  );
  if (!link) return null;

  const url = new URL(link.href, location.origin);
  const videoId = url.searchParams.get("v") ?? (url.pathname.startsWith("/shorts/") ? url.pathname.split("/").filter(Boolean)[1] : "");
  if (!videoId) return null;

  const title = (
    link.textContent ||
    link.getAttribute("title") ||
    card.querySelector("#video-title")?.textContent ||
    ""
  ).trim();

  const channelName = readCardChannelName(card);

  const statusBadges = [...card.querySelectorAll<HTMLElement>(
    "ytd-thumbnail-overlay-time-status-renderer, ytd-badge-supported-renderer, .badge-shape-wiz__text, .ytBadgeShapeText"
  )];
  const timeText = statusBadges[0]?.textContent?.trim() || "";
  const isLive = statusBadges.some((badge) => {
    const label = (badge.getAttribute("aria-label") || badge.textContent || "").trim();
    return /^(canlı|canlı yayın|live|live now)$/i.test(label);
  });
  const parts = timeText.split(":").map(Number);
  const durationSeconds = parts.length === 2 ? parts[0] * 60 + parts[1] : parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : 0;

  const thumbImg = card.querySelector<HTMLImageElement>("ytd-thumbnail img, img");
  const thumbnailUrl = thumbImg?.src || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  return {
    videoId,
    title,
    channelName,
    durationSeconds,
    url: url.pathname.startsWith("/shorts/") ? `https://www.youtube.com/shorts/${videoId}` : `https://www.youtube.com/watch?v=${videoId}`,
    thumbnailUrl,
    channelAvatarUrl: card.querySelector<HTMLImageElement>("#avatar img, yt-avatar-shape img, .yt-spec-avatar-shape__image, #channel-thumbnail img")?.src,
    contentType: classifyContentType({ path: url.pathname, durationSeconds, title, channelName, isLive }),
    // Boş bırakılırsa konu sinyali feed skorlarında tamamen devre dışı kalıyor.
    topics: classifyTopics(title, channelName),
  };
}

/**
 * YouTube kartları aynı DOM elemanını farklı bir video için geri dönüştürebilir
 * veya yalnızca DemirTube rozetinin iç düğümlerini silebilir. DOM işareti ile
 * gerçekten bağlı rozet uyuşmuyorsa kartı yeniden analize hazırlar.
 */
export function repairFeedCardState(card: HTMLElement, currentVideoId: string) {
  const wrappers = [...card.querySelectorAll<HTMLElement>(".demirtube-feed-analysis")];
  const validWrapper = wrappers.find((wrapper) =>
    wrapper.querySelector<HTMLElement>(".demirtube-feed-badge[data-video-id]")?.dataset.videoId === currentVideoId
  );

  if (validWrapper) {
    wrappers.forEach((wrapper) => {
      if (wrapper === validWrapper) return;
      const instanceId = wrapper.dataset.instanceId;
      wrapper.remove();
      if (instanceId) document.querySelectorAll<HTMLElement>(".dt-feed-mini-summary[data-owner]").forEach((summary) => {
        if (summary.dataset.owner === instanceId) summary.remove();
      });
    });
    card.dataset.demirtubeAnalyzed = "true";
    delete card.dataset.demirtubePending;
    return false;
  }

  const validPending = card.dataset.demirtubePending
    && wrappers.some((wrapper) =>
      wrapper.dataset.videoId === currentVideoId
      && Boolean(wrapper.querySelector(".demirtube-feed-skeleton"))
    );
  if (validPending) return false;

  wrappers.forEach((wrapper) => {
    const instanceId = wrapper.dataset.instanceId;
    wrapper.remove();
    if (instanceId) document.querySelectorAll<HTMLElement>(".dt-feed-mini-summary[data-owner]").forEach((summary) => {
      if (summary.dataset.owner === instanceId) summary.remove();
    });
  });
  delete card.dataset.demirtubeAnalyzed;
  delete card.dataset.demirtubePending;
  return true;
}

export function feedResultTargetIsCurrent(card: HTMLElement, wrapper: HTMLElement, expectedVideoId: string) {
  if (!card.isConnected || !wrapper.isConnected) return false;
  return extractMetadataFromCard(card)?.videoId === expectedVideoId;
}

/**
 * Kartın konumu ve görünürlük sırası, tek bir okuma turunda çıkarılır.
 *
 * Önceki hâli tarayıcıyı kare düşürecek kadar zorluyordu ve sebebi iki ayrı
 * hataydı:
 *
 *   1. `sortByVisibility` `getBoundingClientRect()`'i KARŞILAŞTIRICININ İÇİNDE
 *      çağırıyordu. Sıralama O(n log n) karşılaştırma yapar; yani n kart için
 *      n değil, yüzlerce konum okuması oluyordu.
 *   2. `candidates` okuma ile yazmayı birbirine geçiriyordu: her kart için önce
 *      `getComputedStyle` + `getBoundingClientRect` (okuma), hemen ardından
 *      `dataset.demirtubePending` (yazma). Bu düzen tarayıcıyı her kartta
 *      yeniden yerleşim (forced reflow) yapmaya zorlar — "layout thrashing".
 *
 * Artık tüm konumlar önce okunur, sonra yazılır; pahalı stil ve DOM sorguları
 * ise yalnızca gerçekten puanlanacak ilk N kart için çalışır. Eskiden sayfadaki
 * TÜM kartlar için çalışıp sonucun çoğu atılıyordu.
 */
type RankedCard = { card: HTMLElement; top: number; rank: number };

function rankedCards(): RankedCard[] {
  const cards = [...document.querySelectorAll<HTMLElement>(CARD_SELECTOR)]
    .filter((card) => !card.parentElement?.closest(CARD_SELECTOR));
  const viewportHeight = window.innerHeight;
  const ranked: RankedCard[] = [];

  // Yalnızca okuma yapılan tur: araya tek bir DOM yazması girmemeli.
  for (const card of cards) {
    if (!card.isConnected) continue;
    const rect = card.getBoundingClientRect();
    // Genişliği veya yüksekliği olmayan kart görünmüyordur; `display:none`
    // durumunu da bu yakalar ve `getComputedStyle`'a gerek bırakmaz.
    if (rect.width <= 0 || rect.height <= 0) continue;
    const rank = rect.top >= 0 && rect.bottom <= viewportHeight ? 2
      : rect.bottom > 0 && rect.top < viewportHeight ? 1
        : 0;
    ranked.push({ card, top: rect.top, rank });
  }

  return ranked.toSorted((a, b) => b.rank - a.rank || Math.abs(a.top) - Math.abs(b.top));
}

export function candidates(limit: number): Candidate[] {
  const list: Candidate[] = [];

  for (const { card } of rankedCards()) {
    if (list.length >= limit) break;
    // Görünürlüğün pahalı yarısı (`getComputedStyle`) yalnızca burada, yani
    // en fazla `limit` kart için çalışır.
    const style = getComputedStyle(card);
    if (style.visibility === "hidden" || style.opacity === "0") continue;
    const mount = findCardAnchor(card);
    if (!mount) continue;
    const metadata = extractMetadataFromCard(card);
    if (!metadata || !metadata.title) continue;
    if (!repairFeedCardState(card, metadata.videoId)) continue;
    card.dataset.demirtubePending = "true";
    list.push({ card, mount, metadata });
  }

  return list;
}

// ── Stil Enjeksiyonu ─────────────────────────────────────────────────────────

function injectStyles() {
  if (document.querySelector("#demirtube-feed-styles")) return;
  const style = document.createElement("style");
  style.id = "demirtube-feed-styles";
  style.textContent = `${pageTokens}
    .demirtube-feed-analysis {
      margin-top: 2px;
      margin-bottom: 2px;
      display: flex !important;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      position: relative;
      z-index: 10;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
    }
    .demirtube-feed-analysis.detail-open { z-index: 99990; }
    .demirtube-card-elevated { position: relative !important; z-index: 99980 !important; }
    .demirtube-feed-analysis * { box-sizing: border-box; }
    .demirtube-feed-skeleton {
      display: inline-block;
      width: 120px;
      height: 24px;
      border-radius: 99px;
      background: linear-gradient(90deg, var(--dt-fill) 25%, var(--dt-fill) 50%, var(--dt-fill) 75%);
      background-size: 200% 100%;
      animation: dt-skeleton-anim 1.5s infinite;
    }
    @keyframes dt-skeleton-anim {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    /* Keşfet rozeti: YouTube kartının altında duran bir ölçüm etiketi.
       Yuvarlak hap, parıltı ve gradyan yerine düz, köşeli, okunur bir şerit;
       durum rengi noktada değil sol kenar çubuğunda taşınır. */
    .demirtube-feed-badge {
      display: inline-flex !important;
      align-items: center;
      gap: 8px;
      padding: 4px 10px 4px 8px;
      border-radius: 4px;
      background: var(--dt-bg) !important;
      border: 1px solid var(--dt-border);
      border-left: 3px solid var(--dt-tint);
      color: var(--dt-text) !important;
      font: 600 13px/1.25 var(--dt-font) !important;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: none;
      transition: border-color .16s ease, background .16s ease;
      flex-shrink: 0;
    }
    .demirtube-feed-badge:hover {
      background: var(--dt-bg) !important;
      border-color: color-mix(in srgb,var(--dt-tint) 55%,transparent);
    }
    .demirtube-feed-badge.strong  { border-left-color: var(--dt-positive); color: var(--dt-text) !important; }
    .demirtube-feed-badge.warning { border-left-color: var(--dt-negative); color: var(--dt-text) !important; }

    /* Nokta yerine ince bir işaret: kenar çubuğu zaten durumu söylüyor. */
    .demirtube-feed-dot {
      width: 4px; height: 14px; border-radius: 1px; background: var(--dt-tint);
      flex: 0 0 auto; box-shadow: none;
    }
    .demirtube-feed-badge.strong  .demirtube-feed-dot { background: var(--dt-positive); }
    .demirtube-feed-badge.warning .demirtube-feed-dot { background: var(--dt-negative); }

    .demirtube-feed-score {
      padding: 2px 8px;
      border-radius: 8px;
      background: var(--dt-fill);
      font: 700 13px/1 var(--dt-font) !important;
      font-size:13px !important;
      color: var(--dt-text) !important;
      letter-spacing: -0.02em;
    }
    .demirtube-feed-badge.strong  .demirtube-feed-score {
      background: var(--dt-tint-soft);
      color: var(--dt-positive) !important;
      border: 1px solid var(--dt-positive);
    }
    .demirtube-feed-badge.warning .demirtube-feed-score {
      background: var(--dt-tint-soft);
      color: var(--dt-negative) !important;
      border: 1px solid var(--dt-negative);
    }

    /* Segmentli puan halkası + karar etiketi */
    .demirtube-feed-badge {
      appearance: none;
      min-height: 40px;
      gap: 7px;
      padding: 3px 9px 3px 4px;
      border-radius: 11px;
      text-align: left;
      box-shadow: none;
    }
    /* Puan halkası değil, ölçüm bloğu: konik gradyanlı donut her yapay zekâ
       ürününde var. Puan kendi karesinde durur, altındaki ince çizgi puanın
       0–100 ölçeğindeki yerini gösterir. */
    .demirtube-feed-ring {
      --dt-feed-score: 0;
      width: 34px; height: 34px; flex: 0 0 auto; position: relative;
      display: grid; place-items: center;
      border: 1px solid color-mix(in srgb,var(--dt-tint) 45%,transparent); border-radius: 4px;
      background: color-mix(in srgb,var(--dt-tint) 8%,transparent);
    }
    .demirtube-feed-ring::after {
      content: ""; position: absolute; left: 3px; right: 3px; bottom: 3px; height: 2px;
      border-radius: 1px; background: var(--dt-fill);
    }
    .demirtube-feed-ring::before {
      content: ""; position: absolute; left: 3px; bottom: 3px; height: 2px; z-index: 1;
      width: calc((100% - 6px) * var(--dt-feed-score) / 100);
      border-radius: 1px; background: var(--dt-tint);
    }
    .demirtube-feed-ring strong {
      position: relative; z-index: 1; margin-bottom: 3px;
      color: var(--dt-text) !important;
      font: 600 14px/1 var(--dt-font) !important;
      font-variant-numeric: tabular-nums;
    }
    .demirtube-feed-badge.strong .demirtube-feed-ring { border-color: var(--dt-positive); }
    .demirtube-feed-badge.strong .demirtube-feed-ring::before { background: var(--dt-positive); }
    .demirtube-feed-badge.warning .demirtube-feed-ring { border-color: var(--dt-negative); }
    .demirtube-feed-badge.warning .demirtube-feed-ring::before { background: var(--dt-negative); }
    .demirtube-feed-badge:not([data-scored="true"]) .demirtube-feed-ring::before { width: 0; }
    .demirtube-feed-badge-copy { display:grid; gap:2px; min-width:0; }
    .demirtube-feed-badge-copy>strong { color:var(--dt-tint-text) !important; font-size:12px !important; line-height:1.1 !important; }
    .demirtube-feed-badge.strong .demirtube-feed-badge-copy>strong { color:var(--dt-positive) !important; }
    .demirtube-feed-badge.warning .demirtube-feed-badge-copy>strong { color:var(--dt-tint-text) !important; }
    .demirtube-feed-badge-copy>small { color:var(--dt-muted) !important; font:500 11px/1.2 var(--dt-font) !important; }
    .demirtube-feed-badge:focus-visible { outline:2px solid var(--dt-tint); outline-offset:2px; }
    .dt-feed-mini-summary {
      position:fixed; top:0; left:0; z-index:2147483646;
      width:min(286px,calc(100vw - 24px)); display:grid; gap:0;
      box-sizing:border-box;
      padding:13px; border:1px solid var(--dt-border); border-radius:13px;
      background:var(--dt-bg) !important; color:var(--dt-text) !important; box-shadow:0 18px 38px rgba(0,0,0,.58);
      opacity:0; visibility:hidden; transform:translateY(-4px); pointer-events:none;
      transition:opacity .14s ease,transform .14s ease,visibility .14s;
      font:13px/1.35 var(--dt-font) !important;
    }
    .dt-feed-mini-summary.mini-open {
      opacity:1 !important; visibility:visible !important; transform:translateY(0) !important;
    }
    .dt-feed-mini-summary>strong { margin-bottom:7px; color:var(--dt-tint-text) !important; font-size:14px; }
    .dt-feed-mini-summary>span { display:flex; justify-content:space-between; gap:12px; padding:7px 0; border-top:1px solid var(--dt-border); }
    .dt-feed-mini-summary small { color:var(--dt-text) !important; font-size:11px !important; }
    .dt-feed-mini-summary b { color:var(--dt-text) !important; font-size:11px !important; text-align:right; }

    /* Feature #7: True Title Clickbait Badge */
    .dt-true-title-badge {
      display: inline-flex; align-items: center; margin-top: 4px;
      font: 700 13px var(--dt-font) !important; font-size:13px !important;
      color: var(--dt-negative); background: color-mix(in srgb,var(--dt-negative) 16%,transparent);
      border: 1px solid var(--dt-negative);
      padding: 4px 10px; border-radius: 8px; width: fit-content;
      animation: dt-glow-warning 3s infinite alternate;
    }
    @keyframes dt-glow-warning {
      0% { box-shadow: none; }
      100% { box-shadow: none; }
    }

    .dt-watched-badge {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 3px 8px; border-radius: 8px;
      font-size:12px !important; font-weight: 700 !important;
      background: color-mix(in srgb,var(--dt-tint) 15%,transparent); border: 1px solid color-mix(in srgb,var(--dt-tint) 40%,transparent);
      color: var(--dt-tint-text) !important;
    }

    .dt-channel-trust-badge {
      display: inline-flex; align-items: center; gap: 4px; margin-left: 4px;
      padding: 3px 7px; border-radius: 8px;
      font-size:12px !important; font-weight: 600 !important;
      background: var(--dt-surface); border: 1px solid var(--dt-border);
      color: var(--dt-text) !important; box-shadow: none;
    }
    .dt-channel-trust-badge:hover {
      border-color: color-mix(in srgb,var(--dt-tint) 32%,transparent);
    }

    /* Glassmorphic Popover */
    .demirtube-feed-detail {
      position: absolute; right: 0; left: auto; top: calc(100% + 8px);
      width: min(320px, calc(100vw - 24px)); max-width: calc(100vw - 24px);
      min-width: 0; padding: 16px; border-radius: 16px; overflow-wrap: anywhere;
      background: var(--dt-bg) !important;
      border: 1px solid var(--dt-border); color: var(--dt-text) !important;
      box-shadow: 0 18px 42px rgba(0, 0, 0, 0.56); font:14px/1.5 var(--dt-font) !important;
      z-index: 99999;
    }
    .demirtube-feed-detail[hidden] { display: none !important; }
    .demirtube-feed-detail-heading { display: flex; align-items: center; gap: 7px; margin-bottom: 5px; color: var(--dt-text); font-size:15px; font-weight: 600; }
    .demirtube-feed-detail-title { display: -webkit-box; overflow: hidden; margin-bottom: 12px; color: var(--dt-text); font-size:12px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .demirtube-feed-detail-method { margin: 0 0 12px; padding: 9px 10px; border: 1px solid color-mix(in srgb,var(--dt-tint) 20%,transparent); border-radius: 9px; background: color-mix(in srgb,var(--dt-tint) 6%,transparent); color: var(--dt-text); font-size:12px; line-height: 1.5; }
    .demirtube-feed-detail-row { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 10px; padding: 9px 0; border-bottom: 1px solid var(--dt-border); color: var(--dt-text); font-size:13px; }
    .demirtube-feed-detail-row span { display:grid; gap:2px; min-width:0; }
    .demirtube-feed-detail-row small { overflow:hidden; color:var(--dt-text); font-size:11px; text-overflow:ellipsis; white-space:nowrap; }
    .demirtube-feed-detail-row b { color: var(--dt-text); font-size:13px; }
    .demirtube-feed-detail-reason { display: block; margin-top: 10px; color: var(--dt-text); font-size:12px; line-height: 1.5; }
    .demirtube-feed-detail button {
      margin-top: 12px; padding: 10px 14px; border: 0; border-radius: 10px;
      background: var(--dt-tint); color: var(--dt-text);
      font: 600 13px var(--dt-font); cursor: pointer; width: 100%;
      box-shadow: 0 6px 18px color-mix(in srgb,var(--dt-tint-text) 22%,transparent);
    }
    .demirtube-feed-detail button:hover { filter:brightness(1.08); }

    /* Feature #11: Thumbnail Chapter Overlay */
    .dt-thumb-chapter-overlay {
      position: absolute; bottom: 8px; left: 8px; right: 8px;
      padding: 6px 12px; border-radius: 8px; background: var(--dt-bg); border: 1px solid var(--dt-border);
      color: var(--dt-text); font-size:12px; font-weight: 700; z-index: 100;
      opacity: 0; pointer-events: none; transition: opacity 0.2s ease, transform 0.2s ease;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
    }
    ytd-thumbnail:hover .dt-thumb-chapter-overlay { opacity: 1; pointer-events: auto; transform: translateY(-2px); }
  
    /* === Apple dili (2026-12-11) ======================================
       Rozet küçük bir kapsül: dolgu zemin, kenarlık ve kenar şeridi yok.
       Durum yalnızca puanın renginde: iyi yeşil, riskli kırmızı. */
    .demirtube-feed-badge {
      border: 0 !important;
      border-radius: 10px !important;
      background: var(--dt-fill) !important;
      box-shadow: none !important;
    }
    .demirtube-feed-badge:hover { background: var(--dt-fill-strong) !important; }
    .demirtube-feed-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--dt-muted); }
    .demirtube-feed-badge .demirtube-feed-score,
    .demirtube-feed-badge.strong .demirtube-feed-score,
    .demirtube-feed-badge.warning .demirtube-feed-score { border: 0 !important; background: transparent !important; }

    /* === Apple dili v2 (2026-12-11, Berk: "bunlarda aynı şekil") ========
       Rozet kutu değil, YouTube'un kendi alt bilgi satırı gibi tek satır:
       renkli küçük puan kapsülü + karar + noktayla ayrılmış ek bilgiler.
       Çerçeve, ikinci dolgu, ölçek çubuğu yok. Güven ve örnek sayısı
       tıklayınca açılan ayrıntıda. */
    .demirtube-feed-analysis { gap: 0 !important; margin-top: 4px; }
    .demirtube-feed-badge, .demirtube-feed-badge:hover {
      min-height: 24px !important; padding: 0 6px 0 0 !important; gap: 7px !important;
      border: 0 !important; border-radius: 6px !important;
      background: transparent !important; box-shadow: none !important;
    }
    .demirtube-feed-badge:hover .demirtube-feed-badge-copy > strong { text-decoration: underline; text-underline-offset: 2px; }
    .demirtube-feed-ring, .demirtube-feed-badge.strong .demirtube-feed-ring, .demirtube-feed-badge.warning .demirtube-feed-ring {
      width: auto !important; min-width: 28px; height: 20px !important; padding: 0 6px;
      border: 0 !important; border-radius: 999px !important; background: var(--dt-fill) !important;
    }
    .demirtube-feed-ring::before, .demirtube-feed-ring::after { display: none !important; }
    .demirtube-feed-ring strong { margin: 0 !important; color: var(--dt-text) !important; font: 600 12px/1 var(--dt-font) !important; }
    .demirtube-feed-badge.strong .demirtube-feed-ring { background: color-mix(in srgb, var(--dt-positive) 16%, transparent) !important; }
    .demirtube-feed-badge.strong .demirtube-feed-ring strong { color: var(--dt-positive) !important; }
    .demirtube-feed-badge.warning .demirtube-feed-ring { background: color-mix(in srgb, var(--dt-negative) 14%, transparent) !important; }
    .demirtube-feed-badge.warning .demirtube-feed-ring strong { color: var(--dt-negative) !important; }
    .demirtube-feed-badge-copy { display: flex !important; }
    .demirtube-feed-badge-copy > strong, .demirtube-feed-badge.strong .demirtube-feed-badge-copy > strong, .demirtube-feed-badge.warning .demirtube-feed-badge-copy > strong {
      color: var(--dt-text) !important; font: 500 12px/1.2 var(--dt-font) !important;
    }
    .demirtube-feed-badge-copy > small { display: none !important; }
    .dt-channel-trust-badge, .dt-channel-trust-badge:hover, .dt-watched-badge, .dt-true-title-badge {
      margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 0 !important;
      background: transparent !important; box-shadow: none !important; animation: none !important;
      color: var(--dt-muted) !important; font: 400 12px/1.2 var(--dt-font) !important;
    }
    .dt-channel-trust-badge::before, .dt-watched-badge::before, .dt-true-title-badge::before { content: "·"; margin: 0 6px 0 2px; color: var(--dt-muted); }
    .dt-true-title-badge { color: var(--dt-negative) !important; }
    .dt-feed-mini-summary, .demirtube-feed-detail { border: 0 !important; border-radius: 12px !important; background: var(--dt-surface) !important; box-shadow: var(--dt-shadow) !important; }
    .dt-feed-mini-summary > strong { color: var(--dt-text) !important; font-weight: 600; }

    /* === v3 (Berk: "video altındaki yüzdeleri hiç beğenmedim") ==========
       Satırda sayı yok: renkli nokta + karar kelimesi. Nokta yeşilse iyi,
       turuncuysa orta, kırmızıysa riskli; veri yoksa gri. Puan, kanal
       geçmişi ve güven tıklayınca açılan ayrıntıda. */
    .demirtube-feed-ring, .demirtube-feed-badge.strong .demirtube-feed-ring, .demirtube-feed-badge.warning .demirtube-feed-ring {
      width: 8px !important; min-width: 8px !important; height: 8px !important; padding: 0 !important;
      border-radius: 50% !important; background: var(--dt-tint) !important;
    }
    .demirtube-feed-badge.strong .demirtube-feed-ring { background: var(--dt-positive) !important; }
    .demirtube-feed-badge.warning .demirtube-feed-ring { background: var(--dt-negative) !important; }
    .demirtube-feed-badge:not([data-scored="true"]) .demirtube-feed-ring { background: var(--dt-muted) !important; }
    .demirtube-feed-ring strong { display: none !important; }
    .demirtube-feed-badge, .demirtube-feed-badge:hover { gap: 6px !important; }
    .demirtube-feed-badge-copy > strong { color: var(--dt-muted) !important; font-weight: 400 !important; }
    .demirtube-feed-badge:hover .demirtube-feed-badge-copy > strong { color: var(--dt-text) !important; }
    .dt-channel-trust-badge { display: none !important; }

    /* === v4 (Berk: "rozetleri geri getir, estetik dursun") ================
       Puan geri geldi ama kutu değil, tek kapsül: durumun renginin çok açık
       tonu zemin, puan o renkte kalın, yanında ince ayraç ve karar. Yüzde
       ve kanal geçmişi satırda yok, ayrıntıda. Veri yoksa gri kapsül, sayı yok. */
    .demirtube-feed-badge, .demirtube-feed-badge:hover {
      --dt-tone: var(--dt-tint-text);
      min-height: 22px !important; padding: 0 10px 0 9px !important; gap: 0 !important;
      border-radius: 999px !important; background: color-mix(in srgb, var(--dt-tone) 12%, transparent) !important;
      transition: background-color .15s ease !important;
    }
    .demirtube-feed-badge:hover { background: color-mix(in srgb, var(--dt-tone) 20%, transparent) !important; }
    .demirtube-feed-badge.strong { --dt-tone: var(--dt-positive); }
    .demirtube-feed-badge.warning { --dt-tone: var(--dt-negative); }
    .demirtube-feed-badge:not([data-scored="true"]) { --dt-tone: var(--dt-muted); }
    .demirtube-feed-ring, .demirtube-feed-badge.strong .demirtube-feed-ring, .demirtube-feed-badge.warning .demirtube-feed-ring {
      width: auto !important; min-width: 0 !important; height: auto !important; padding: 0 !important;
      border-radius: 0 !important; background: transparent !important;
    }
    .demirtube-feed-ring strong {
      display: block !important; color: var(--dt-tone) !important;
      font: 700 12px/1 var(--dt-font) !important; font-variant-numeric: tabular-nums; letter-spacing: -.01em;
    }
    .demirtube-feed-badge:not([data-scored="true"]) .demirtube-feed-ring { display: none !important; }
    .demirtube-feed-badge[data-scored="true"] .demirtube-feed-badge-copy::before {
      content: ""; width: 1px; height: 11px; margin: 0 8px; background: color-mix(in srgb, var(--dt-tone) 35%, transparent);
    }
    .demirtube-feed-badge-copy { align-items: center; }
    .demirtube-feed-badge-copy > strong, .demirtube-feed-badge:hover .demirtube-feed-badge-copy > strong {
      color: var(--dt-text) !important; font: 500 12px/1 var(--dt-font) !important; text-decoration: none !important;
    }
    .demirtube-feed-badge:not([data-scored="true"]) .demirtube-feed-badge-copy > strong { color: var(--dt-muted) !important; }

    /* v5 (Berk: "yüzdeyi biraz görünebilir yap"): puan, durum renginde dolu
       küçük bir hapın içinde beyaz; kapsülün geri kalanı aynı rengin açık tonu. */
    .demirtube-feed-badge, .demirtube-feed-badge:hover { min-height: 24px !important; padding: 0 10px 0 3px !important; }
    .demirtube-feed-badge:not([data-scored="true"]) { padding-left: 10px !important; }
    .demirtube-feed-badge[data-scored="true"] .demirtube-feed-ring {
      display: grid !important; place-items: center; min-width: 26px !important; height: 18px !important;
      padding: 0 6px !important; border-radius: 999px !important; background: var(--dt-tone) !important;
    }
    .demirtube-feed-badge[data-scored="true"] .demirtube-feed-ring strong { color: #fff !important; font: 700 12.5px/1 var(--dt-font) !important; }
    .demirtube-feed-badge[data-scored="true"] .demirtube-feed-badge-copy::before { display: none; }
    .demirtube-feed-badge[data-scored="true"] .demirtube-feed-badge-copy { margin-left: 7px; }
    .demirtube-feed-badge-copy > strong, .demirtube-feed-badge:hover .demirtube-feed-badge-copy > strong { font-size: 12.5px !important; font-weight: 600 !important; }
`;
  document.documentElement.append(style);
}

// ── Skeleton (yükleniyor) ───────────────────────────────────────────────────

function renderSkeleton(candidate: Candidate) {
  const wrapper = document.createElement("div");
  wrapper.className = "demirtube-feed-analysis";
  wrapper.dataset.videoId = candidate.metadata.videoId;
  wrapper.dataset.instanceId = `${candidate.metadata.videoId}-${++feedInstanceSequence}`;
  const skeleton = document.createElement("span");
  skeleton.className = "demirtube-feed-skeleton";
  wrapper.append(skeleton);
  candidate.mount.append(wrapper);
  return wrapper;
}

function withFeedTimeout<T>(request: Promise<T>, timeoutMs = 12_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("Keşfet analizi zaman aşımına uğradı.")), timeoutMs);
    request.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); }
    );
  });
}

function clearPendingFeedDecorations() {
  document.querySelectorAll<HTMLElement>(".demirtube-feed-analysis").forEach((wrapper) => {
    if (wrapper.querySelector(".demirtube-feed-skeleton")) wrapper.remove();
  });
  document.querySelectorAll<HTMLElement>("[data-demirtube-pending]").forEach((card) => {
    delete card.dataset.demirtubePending;
  });
}

export function clearFeedDecorations() {
  closeOpenDetail();
  document.querySelectorAll(".demirtube-feed-analysis, .dt-feed-mini-summary").forEach((item) => item.remove());
  document.querySelectorAll<HTMLElement>("[data-demirtube-analyzed], [data-demirtube-pending]").forEach((card) => {
    delete card.dataset.demirtubeAnalyzed;
    delete card.dataset.demirtubePending;
    card.classList.remove("demirtube-card-elevated");
  });
}

// ── Rozet Render Etme ───────────────────────────────────────────────────────

function renderBadge(
  wrapper: HTMLElement,
  candidate: Candidate,
  decision: VideoDecision
) {
  wrapper.innerHTML = "";
  const result = decision.preference;
  const finalScore = decision.score;
  const warning = result.intelligence.signals.some((signal) => signal.tone === "warning");

  const badge = document.createElement("button");
  badge.type = "button";
  badge.className = `demirtube-feed-badge ${finalScore !== undefined && finalScore >= 70 ? "strong" : warning || (finalScore !== undefined && finalScore < 45) ? "warning" : ""}`;
  badge.dataset.scored = String(finalScore !== undefined);
  badge.dataset.videoId = candidate.metadata.videoId;
  badge.setAttribute("aria-label", finalScore === undefined ? "DemirTube: kişisel puan için veri yetersiz" : `DemirTube: ${decision.decisionLabel}, 100 üzerinden ${finalScore}`);

  const scoreRing = document.createElement("span");
  scoreRing.className = "demirtube-feed-ring";
  if (finalScore !== undefined) {
    scoreRing.style.setProperty("--dt-feed-angle", `${finalScore * 3.6}deg`);
    scoreRing.style.setProperty("--dt-feed-score", String(Math.round(finalScore)));
  }
  const scoreValue = document.createElement("strong");
  scoreValue.textContent = finalScore === undefined ? "—" : String(finalScore);
  scoreRing.append(scoreValue);

  const badgeCopy = document.createElement("span");
  badgeCopy.className = "demirtube-feed-badge-copy";
  const label = document.createElement("strong");
  label.textContent = decision.decisionLabel;
  const confidence = document.createElement("small");
  const confidenceCount = result.model.confidence === "high" ? 3 : result.model.confidence === "medium" ? 2 : 1;
  confidence.textContent = `${"●".repeat(confidenceCount)}${"○".repeat(3 - confidenceCount)} · ${result.model.sampleCount} video`;
  badgeCopy.append(label, confidence);

  badge.append(scoreRing, badgeCopy);

  const miniSummary = document.createElement("div");
  miniSummary.className = "dt-feed-mini-summary";
  miniSummary.dataset.owner = wrapper.dataset.instanceId;
  const miniTitle = document.createElement("strong");
  miniTitle.textContent = "Neden öneriliyor?";
  const topContribution = decision.scoreContributions.toSorted((a, b) => b.points - a.points)[0];
  const miniRows = [
    ["Tahmini aktif süre", decision.estimatedActiveMinutes ? `${decision.estimatedActiveMinutes} dk` : "Ölçülmedi"],
    [topContribution?.label ?? "Kişisel kanıt", topContribution ? `${topContribution.points > 0 ? "+" : ""}${topContribution.points} puan` : "Biriktiriliyor"],
    ["Veri güveni", result.model.confidence === "high" ? "Yüksek" : result.model.confidence === "medium" ? "Orta" : "Düşük"],
  ];
  miniSummary.append(miniTitle);
  miniRows.forEach(([key, value]) => {
    const row = document.createElement("span");
    const caption = document.createElement("small");
    caption.textContent = key;
    const strong = document.createElement("b");
    strong.textContent = value;
    row.append(caption, strong);
    miniSummary.append(row);
  });

  // "✓ İzledin" rozeti — YouTube izlenen videoyu tekrar önerdiğinde tuzağa düşmeyi önler.
  if (decision.existingWatch) {
    const watched = document.createElement("span");
    watched.className = "dt-watched-badge";
    const days = Math.floor((Date.now() - new Date(decision.existingWatch.lastSeenAt).getTime()) / 86_400_000);
    const when = !Number.isFinite(days) || days < 0 ? "daha önce" : days === 0 ? "bugün" : days === 1 ? "dün" : `${days} gün önce`;
    watched.textContent = `${when} izledin`;
    wrapper.append(watched);
  }

  // Kanal yüzdesi yalnızca en az üç kişisel örnek varsa gösterilir.
  const channelTrustBadge = document.createElement("span");
  channelTrustBadge.className = "dt-channel-trust-badge";
  channelTrustBadge.textContent = decision.channelTrust.score === undefined
    ? `Kanal: ${decision.channelTrust.sampleCount} geçmiş video`
    : `Kanal geçmişi %${decision.channelTrust.score}`;

  // Feature #7: Yanıltıcı Başlık (Clickbait Shield) Rozeti
  const isClickbait = result.intelligence.signals.some((s) => s.label.toLowerCase().includes("clickbait") || s.tone === "warning");
  if (isClickbait) {
    const trueTitle = document.createElement("span");
    trueTitle.className = "dt-true-title-badge";
    trueTitle.textContent = `Başlık riski · ${candidate.metadata.title.slice(0, 32)}…`;
    wrapper.append(trueTitle);
  }

  const highlights = candidate.metadata.transcriptAnalysis?.keyMoments.map(m => m.label).slice(0, 3) 
    || candidate.metadata.topics.slice(0, 3);
    
  const thumbContainer = candidate.card.querySelector<HTMLElement>("ytd-thumbnail, .yt-lockup-metadata-view-model-wiz");
  if (highlights.length > 0 && thumbContainer && !thumbContainer.querySelector(".dt-thumb-chapter-overlay")) {
    const thumbOverlay = document.createElement("div");
    thumbOverlay.className = "dt-thumb-chapter-overlay";
    const thumbLabel = document.createElement("strong");
    thumbLabel.textContent = "Öne Çıkanlar:";
    thumbOverlay.append(thumbLabel, ` ${highlights.join(" • ")}`);
    thumbContainer.style.position = "relative";
    thumbContainer.append(thumbOverlay);
  }

  // Popover — başlık ve açıklamalar dış kaynaklı metin içerdiği için
  // innerHTML yerine güvenli DOM düğümleriyle kurulur (XSS koruması).
  const detail = document.createElement("div");
  detail.className = "demirtube-feed-detail";
  detail.hidden = true;

  const text = result.explanation[0] || decision.reasons.join(" • ");
  const detailHeading = document.createElement("div");
  detailHeading.className = "demirtube-feed-detail-heading";
  detailHeading.textContent = finalScore === undefined ? "Veri yetersiz · puan yok" : `${decision.decisionLabel} · ${finalScore}/100`;
  const detailTitle = document.createElement("span");
  detailTitle.className = "demirtube-feed-detail-title";
  detailTitle.textContent = candidate.metadata.title;
  const detailMethod = document.createElement("p");
  detailMethod.className = "demirtube-feed-detail-method";
  detailMethod.textContent = finalScore === undefined
    ? "Yeterli geçmiş olmadığı için kişisel puan üretilmedi. Aşağıda yalnızca ölçülebilen kanıtlar gösteriliyor."
    : `Bu puan ${result.model.sampleCount} geçmiş videodaki kanal, konu, süre ve başlık davranışına dayanıyor.`;
  const detailText = document.createElement("small");
  detailText.className = "demirtube-feed-detail-reason";
  detailText.textContent = text;
  const evidenceRow = (labelText: string, valueText: string, evidenceText: string) => {
    const row = document.createElement("div");
    row.className = "demirtube-feed-detail-row";
    const copy = document.createElement("span");
    const label = document.createElement("span");
    label.textContent = labelText;
    const evidence = document.createElement("small");
    evidence.textContent = evidenceText;
    copy.append(label, evidence);
    const value = document.createElement("b");
    value.textContent = valueText;
    row.append(copy, value);
    return row;
  };
  const detailTrust = evidenceRow(
    "Kanal geçmişi",
    decision.channelTrust.score === undefined ? "Ölçülmedi" : `%${decision.channelTrust.score}`,
    decision.channelTrust.evidence
  );
  const detailNovelty = evidenceRow(
    "Başlık benzerliği",
    decision.novelty.label,
    decision.novelty.evidence
  );
  const contributionRows = decision.scoreContributions
    .toSorted((a, b) => Math.abs(b.points) - Math.abs(a.points))
    .slice(0, 3)
    .map((item) => evidenceRow(item.label, `${item.points > 0 ? "+" : ""}${item.points}`, item.evidence));
  const detailButton = document.createElement("button");
  detailButton.type = "button";
  detailButton.textContent = "Kişisel listeme ekle";
  detail.append(detailHeading, detailTitle, detailMethod, ...contributionRows, detailTrust, detailNovelty, detailText, detailButton);

  detailButton.addEventListener("click", (e) => {
    e.stopPropagation();
    void sendMessage({
      type: "WATCHLIST_TOGGLE",
      item: {
        videoId: candidate.metadata.videoId,
        thumbnailUrl: candidate.metadata.thumbnailUrl,
        channelAvatarUrl: candidate.metadata.channelAvatarUrl,
        channelId: candidate.metadata.channelId,
        title: candidate.metadata.title,
        channelName: candidate.metadata.channelName,
        durationSeconds: candidate.metadata.durationSeconds,
        url: `https://www.youtube.com/watch?v=${candidate.metadata.videoId}`,
        topics: candidate.metadata.topics || [],
        addedAt: new Date().toISOString(),
      },
    });
    detail.hidden = true;
  });

  badge.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const willOpen = detail.hidden === true;
    if (openDetail && openDetail !== detail) closeOpenDetail();
    detail.hidden = !willOpen;
    wrapper.classList.toggle("detail-open", willOpen);
    candidate.card.classList.toggle("demirtube-card-elevated", willOpen);
    openDetail = willOpen ? detail : undefined;
  });
  const showMiniSummary = () => {
    const rect = badge.getBoundingClientRect();
    const summaryWidth = Math.min(286, window.innerWidth - 24);
    const estimatedHeight = 150;
    const isRightRail = candidate.card.matches("ytd-compact-video-renderer")
      || rect.left > window.innerWidth * 0.65;
    const left = isRightRail
      ? Math.max(12, rect.left - summaryWidth - 10)
      : Math.max(12, Math.min(rect.left, window.innerWidth - summaryWidth - 12));
    const top = isRightRail
      ? Math.max(12, Math.min(rect.top, window.innerHeight - estimatedHeight - 12))
      : rect.bottom + 8 + estimatedHeight > window.innerHeight
        ? Math.max(12, rect.top - estimatedHeight - 8)
        : rect.bottom + 8;
    miniSummary.dataset.placement = isRightRail ? "left" : "vertical";
    miniSummary.style.left = `${left}px`;
    miniSummary.style.top = `${top}px`;
    miniSummary.classList.add("mini-open");
  };
  const hideMiniSummary = () => miniSummary.classList.remove("mini-open");
  badge.addEventListener("mouseenter", showMiniSummary);
  badge.addEventListener("mouseleave", hideMiniSummary);
  badge.addEventListener("focus", showMiniSummary);
  badge.addEventListener("blur", hideMiniSummary);
  if (!document.documentElement.dataset.demirtubeDetailDismiss) {
    document.documentElement.dataset.demirtubeDetailDismiss = "true";
    document.addEventListener("click", (event) => {
      if (!openDetail) return;
      const target = event.target;
      if (target instanceof Node && openDetail.parentElement?.contains(target)) return;
      closeOpenDetail();
    }, true);
  }

  wrapper.prepend(badge); // satırın başı: ek bilgiler noktayla arkasından gelir
  document.body.append(miniSummary);
  if (decision.channelTrust.sampleCount > 0) wrapper.append(channelTrustBadge);
  wrapper.append(detail);
  candidate.card.dataset.demirtubeAnalyzed = "true";
  delete candidate.card.dataset.demirtubePending;
}

// ── Ana Dekorasyon Döngüsü ───────────────────────────────────────────────────

export async function startFeedDecorator() {
  let disposed = false;
  let timer = 0;
  let scanning = false;
  /** Üst üste kaç taramanın hata verdiği; geri çekilme ve sessiz mod bundan türer. */
  let consecutiveFailures = 0;
  /**
   * Üst üste kaç tarama yapacak iş bulamadan döndü. Düzenli taramanın aralığı
   * buna göre uzar: izleme sayfasında kartlar rozetlendikten sonra her 5
   * saniyede bir tüm sayfayı taramanın hiçbir karşılığı yok.
   */
  let idleScans = 0;
  let lastStatus = "";
  let feedBadgesEnabled = (await sendMessage<Settings>({ type: "GET_SETTINGS" }).catch(() => undefined))?.feedBadgesEnabled !== false;

  const report = (state: FeedRuntimeStatus["state"], count: number, message: string) => {
    const key = `${state}:${count}:${message}`;
    if (key === lastStatus) return;
    lastStatus = key;
    void sendMessage({
      type: "FEED_STATE",
      status: { state, count, message, updatedAt: new Date().toISOString() }
    }).catch(() => undefined);
  };

  const scan = async () => {
    if (disposed || scanning || !globalThis.chrome?.runtime?.id) return;
    scanning = true;
    let items: Candidate[] = [];
    let wrappers: HTMLElement[] = [];

    try {
      const activeInstances = new Set([...document.querySelectorAll<HTMLElement>(".demirtube-feed-analysis[data-instance-id] .demirtube-feed-badge")]
        .map((item) => item.closest<HTMLElement>(".demirtube-feed-analysis")?.dataset.instanceId));
      document.querySelectorAll<HTMLElement>(".dt-feed-mini-summary[data-owner]").forEach((item) => {
        if (!activeInstances.has(item.dataset.owner)) item.remove();
      });
      if (!feedBadgesEnabled) {
        report("disabled", 0, "Akıllı rozetler ayarlardan kapalı.");
        return;
      }
      injectStyles();

      items = candidates(MAX_CARDS_PER_SCAN);
      if (!items.length) {
        idleScans = Math.min(idleScans + 1, 3);
        const existing = document.querySelectorAll(".demirtube-feed-analysis").length;
        report(
          existing ? "active" : "waiting",
          existing,
          existing ? `${existing} kart analiz edildi.` : "YouTube kartları bekleniyor."
        );
        return;
      }

      // Arka uç üst üste hata verdiğinde iskeleti hiç basmayız: iskelet karta
      // yükseklik ekler, hata onu geri kaldırır ve kartlar 250 ms'de bir aşağı
      // yukarı zıplar. Analiz tekrar çalışana kadar sayfa sabit kalsın.
      idleScans = 0;
      wrappers = consecutiveFailures >= FAILURES_BEFORE_QUIET ? [] : items.map((item) => renderSkeleton(item));

      const fullResults = await withFeedTimeout(sendMessage<VideoDecision[]>({
        type: "GET_FEED_DECISIONS",
        items: items.map((item) => item.metadata)
      }));

      if (!disposed && Array.isArray(fullResults)) {
        let needsRescan = false;
        items.forEach((item, i) => {
          const decision = fullResults[i];
          const wrapper = wrappers[i];
          const stillCurrent = Boolean(wrapper && feedResultTargetIsCurrent(item.card, wrapper, item.metadata.videoId));
          if (decision && wrapper && stillCurrent) {
            renderBadge(wrappers[i], item, decision);
          } else if (wrapper) {
            wrapper.remove();
            delete item.card.dataset.demirtubePending;
            needsRescan = needsRescan || item.card.isConnected;
          }
        });
        consecutiveFailures = 0;
        if (needsRescan) schedule();
        const count = document.querySelectorAll(".demirtube-feed-analysis").length;
        report("active", count, `${count} kart analiz edildi.`);
      } else if (!disposed) {
        throw new Error("Keşfet analizi geçerli sonuç döndürmedi.");
      }
    } catch (error) {
      wrappers.forEach((w) => w.remove());
      items.forEach((item) => { delete item.card.dataset.demirtubePending; });
      
      const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
      // Yalnızca kalıcı 'context invalidated' hatasında durdur. 'receiving end does not exist' geçici SW uyanma hatası olabilir.
      if (message.includes("extension context invalidated")) {
        disposed = true;
      } else {
        consecutiveFailures += 1;
        // Sabit 250 ms ile yeniden denemek, arka uç kalıcı olarak arızalıyken
        // (ör. disk dolu, IndexedDB yazamıyor) saniyede dört kez boşa tarama
        // yapıyordu. Üst sınırı 30 sn olan üstel geri çekilme uygularız.
        const backoff = Math.min(RETRY_BASE_MS * 2 ** (consecutiveFailures - 1), MAX_RETRY_MS);
        report(
          "error",
          0,
          consecutiveFailures >= FAILURES_BEFORE_QUIET
            ? "Keşfet analizi çalışamıyor; yerel veritabanına yazılamıyor olabilir."
            : "Keşfet analizi geçici olarak çalışamadı."
        );
        schedule(backoff);
      }
    } finally {
      scanning = false;
    }
  };

  const schedule = (delayMs = RETRY_BASE_MS) => {
    if (timer || disposed) return;
    timer = window.setTimeout(() => {
      timer = 0;
      void scan();
    }, delayMs);
  };

  const mutationHasVideoCard = (records: MutationRecord[]) => records.some((record) => {
    // Video oynarken sayfadaki DOM değişikliklerinin ezici çoğunluğu
    // oynatıcının kendi içinden gelir: ilerleme çubuğu, süre metni, ipuçları,
    // altyazı satırları. Bunların hiçbiri bir kart eklemez ama her biri için
    // aşağıdaki `querySelector(CARD_SELECTOR)` çalıştırılıyordu — izleme
    // sırasındaki takılmanın en büyük kaynağı buydu. Oynatıcı içinden gelen
    // değişiklikleri en baştan eliyoruz.
    if (record.target instanceof Element && record.target.closest(PLAYER_SELECTOR)) return false;
    return [...record.addedNodes, ...record.removedNodes].some((node) => {
      if (!(node instanceof Element)) return false;
      if (node.matches(".demirtube-feed-analysis, .demirtube-feed-badge")) return true;
      if (node.closest(".demirtube-feed-analysis, .dt-feed-mini-summary, #demirtube-panel-host")) return false;
      return node.matches(CARD_SELECTOR)
        || Boolean(node.querySelector(CARD_SELECTOR))
        || Boolean(node.closest(CARD_SELECTOR));
    });
  });
  const observer = new MutationObserver((records) => {
    if (mutationHasVideoCard(records)) {
      idleScans = 0;
      schedule();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  /**
   * Düzenli tarama, boş geçtikçe seyrekleşir. Sabit 5 saniye, izleme sayfasında
   * kartlar çoktan rozetlenmişken bile sonsuza kadar tam tarama yapıyordu;
   * yeni bir kart geldiğinde MutationObserver zaten sıfırlıyor.
   */
  let periodic = 0;
  const schedulePeriodic = () => {
    if (disposed) return;
    const delay = Math.min(PERIODIC_BASE_MS * 2 ** idleScans, PERIODIC_MAX_MS);
    periodic = window.setTimeout(() => {
      if (document.visibilityState !== "hidden") schedule();
      schedulePeriodic();
    }, delay);
  };
  schedulePeriodic();
  const visibilityListener = () => {
    if (document.visibilityState !== "hidden") schedule();
  };
  document.addEventListener("visibilitychange", visibilityListener);
  const settingsListener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area !== "local") return;
    const next = changes.settings?.newValue as Settings | undefined;
    if (!next || typeof next.feedBadgesEnabled !== "boolean") return;
    feedBadgesEnabled = next.feedBadgesEnabled;
    if (feedBadgesEnabled) schedule();
    else clearFeedDecorations();
  };
  const unsubscribeSettings = onStorageChanged(settingsListener);
  void scan();

  return () => {
    disposed = true;
    if (timer) clearTimeout(timer);
    clearTimeout(periodic);
    document.removeEventListener("visibilitychange", visibilityListener);
    observer.disconnect();
    unsubscribeSettings();
    clearPendingFeedDecorations();
  };
}
