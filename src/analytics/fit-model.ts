// DemirTube · Uyum modeli (fit-v1, 2026-12-11)
//
// Neden var: eski puan beş sinyali (kanal, konu, süre, başlık, format) sabit
// biçimde harmanlıyordu. Berk'in gerçek geçmişiyle (5 400 kayıt, son 500 uygun
// video, her video yalnızca kendinden öncekilerle) ölçüldüğünde:
//   - konu sinyali gerçekle neredeyse ilişkisizdi (ρ 0,05; videoların yarısı
//     "Diğer"), format sinyali hiç ilişkili değildi (ρ −0,01);
//   - ikisi yine de puana %33 ağırlıkla giriyor ve ölçeği aşağı itiyordu:
//     izlenen videoların %72'si "Dikkatli seç" çıkıyordu.
// Üç sinyalli bu model aynı ölçümde tahmin hatasını 25,5 → 23,8 puana indirdi,
// sıralama isabetini (AUC) 0,66 → 0,73'e çıkardı.
//
// Nasıl çalışır:
//   1. Taban: son uygun videolardaki ortalama tamamlama.
//   2. Üç sapma: bu kanalda, bu süre aralığında ve benzer kelimeli başlıklarda
//      tabandan ne kadar farklı izliyorsun. Az örnek varsa tabana çekilir.
//   3. Ağırlıklar kullanıcının kendi geçmişinden öğrenilir (sırt regresyonu);
//      her eğitim örneğinin özellikleri yalnızca kendinden öncekilerle
//      hesaplanır, yani model geleceği görerek öğrenmez.
//   4. Puan yüzdelik dilimdir: 82, izlediğin videoların %82'sinden daha uygun
//      demek. Ölçek böylece kendiliğinden ortalanır.

import type { VideoRecord } from "../shared/types";
import { channelKey, clamp, round } from "../shared/utils";
import { durationBucket } from "./duration";
import { titleWords } from "./keyword-statistics";

export const FIT_MODEL_VERSION = "fit-v1";
/** Bu kadar uygun video yoksa model kurulmaz, eski motor devrede kalır. */
export const FIT_MIN_SAMPLES = 30;
const TRAIN_WINDOW = 400;
const TITLE_WINDOW = 600;
const SHRINK = { channel: 4, duration: 8, title: 3 } as const;
const RIDGE_LAMBDA = 5;
/** Veri azken öğrenilen ağırlıklar yerine kullanılan öncül (Berk'in verisiyle ölçülen değerlerin yuvarlağı). */
const PRIOR_WEIGHTS: FitWeights = { intercept: 0, channel: 1, duration: 1, title: 0.3 };

export type FitWeights = { intercept: number; channel: number; duration: number; title: number };
export type FitFeatures = { base: number; channel: number; duration: number; title: number; channelCount: number };

export type FitModel = {
  version: typeof FIT_MODEL_VERSION;
  sampleCount: number;
  weights: FitWeights;
  /** Eğitim örneklerinin tahminleri, küçükten büyüğe: yüzdelik dilim buradan okunur. */
  sortedEstimates: number[];
  /** Eğitim kalıntılarının %80'lik mutlak sınırı (puan). */
  margin: number;
};

export type FitPrediction = {
  score: number;
  estimatedCompletion: number;
  margin: number;
  features: FitFeatures;
  /** Her sinyalin tahmine katkısı (tamamlama puanı cinsinden). */
  parts: { channel: number; duration: number; title: number };
};

/** Modelin öğrendiği ve puanladığı video: süresi ölçülebilen, en az 30 sn izlenmiş, Shorts/canlı değil. */
export function isFitSample(video: VideoRecord): boolean {
  return video.durationSeconds > 0
    && video.totalActiveWatchSeconds >= 30
    && video.contentType !== "short"
    && video.contentType !== "livestream"
    && !video.excludedFromAnalytics
    && !video.isCurrentlyWatching;
}

const completionOf = (video: VideoRecord) => clamp(video.completionRate * 100, 0, 100);
const shrink = (sum: number, count: number, base: number, strength: number) => (sum + strength * base) / (count + strength);

type Candidate = { channelName: string; durationSeconds: number; title: string };

type Aggregates = { sum: number; count: number; channels: Map<string, [number, number]>; buckets: Map<string, [number, number]> };

const keyCache = new Map<string, string>();
function cachedKey(name: string): string {
  let key = keyCache.get(name);
  if (key === undefined) {
    key = channelKey(name);
    if (keyCache.size > 20_000) keyCache.clear();
    keyCache.set(name, key);
  }
  return key;
}

const emptyAggregates = (): Aggregates => ({ sum: 0, count: 0, channels: new Map(), buckets: new Map() });

function addToAggregates(agg: Aggregates, video: VideoRecord) {
  const value = completionOf(video);
  agg.sum += value; agg.count += 1;
  const key = cachedKey(video.channelName);
  const channel = agg.channels.get(key) ?? [0, 0];
  channel[0] += value; channel[1] += 1; agg.channels.set(key, channel);
  const bucket = durationBucket(video.durationSeconds);
  const group = agg.buckets.get(bucket) ?? [0, 0];
  group[0] += value; group[1] += 1; agg.buckets.set(bucket, group);
}

/**
 * Özellikler toplamlardan okunur. Eğitim geçmişi tek geçişte dolaşıp toplamları
 * artırarak ilerler (her örnek için tüm geçmişi yeniden taramak 1 200 videoda
 * kararı 5 sn'ye çıkarıyordu). `titleWindow` adaydan hemen önceki videolar.
 */
function featuresFrom(candidate: Candidate, agg: Aggregates, titleWindow: VideoRecord[]): FitFeatures {
  const base = agg.count ? agg.sum / agg.count : 50;
  const [channelSum, channelCount] = agg.channels.get(cachedKey(candidate.channelName)) ?? [0, 0];
  const [durationSum, durationCount] = agg.buckets.get(durationBucket(candidate.durationSeconds)) ?? [0, 0];
  const words = new Set(cachedWords(candidate.title));
  let titleSum = 0, titleWeight = 0;
  if (words.size) {
    for (const video of titleWindow) {
      let shared = 0;
      for (const word of cachedWords(video.title)) if (words.has(word)) shared += 1;
      if (shared) { titleSum += shared * completionOf(video); titleWeight += shared; }
    }
  }
  return {
    base,
    channel: shrink(channelSum, channelCount, base, SHRINK.channel) - base,
    duration: shrink(durationSum, durationCount, base, SHRINK.duration) - base,
    title: shrink(titleSum, titleWeight, base, SHRINK.title) - base,
    channelCount,
  };
}

/**
 * Bir adayın özellikleri. `prior` yalnızca adaydan önce izlenen uygun videolar,
 * eskiden yeniye sıralı. Eğitimde ve canlı puanlamada aynı hesap çalışır.
 */
export function fitFeatures(candidate: Candidate, prior: VideoRecord[]): FitFeatures {
  const agg = emptyAggregates();
  prior.forEach((video) => addToAggregates(agg, video));
  return featuresFrom(candidate, agg, prior.slice(-TITLE_WINDOW));
}

const wordCache = new Map<string, string[]>();
function cachedWords(title: string): string[] {
  let words = wordCache.get(title);
  if (!words) {
    words = titleWords(title);
    if (wordCache.size > 20_000) wordCache.clear();
    wordCache.set(title, words);
  }
  return words;
}

const estimate = (features: FitFeatures, weights: FitWeights) => clamp(
  features.base + weights.intercept + weights.channel * features.channel + weights.duration * features.duration + weights.title * features.title,
  0, 100,
);

/** 4×4 sırt regresyonu; kesişim cezalandırılmaz. */
function ridge(rows: number[][], targets: number[]): number[] | undefined {
  const size = rows[0].length;
  const a = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => (i === j && i > 0 ? RIDGE_LAMBDA : 0)));
  const b = Array(size).fill(0);
  rows.forEach((row, n) => {
    for (let i = 0; i < size; i += 1) {
      b[i] += row[i] * targets[n];
      for (let j = 0; j < size; j += 1) a[i][j] += row[i] * row[j];
    }
  });
  // Gauss eleme
  for (let col = 0; col < size; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < size; r += 1) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    if (Math.abs(a[pivot][col]) < 1e-9) return undefined;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    for (let r = 0; r < size; r += 1) {
      if (r === col) continue;
      const factor = a[r][col] / a[col][col];
      for (let c = col; c < size; c += 1) a[r][c] -= factor * a[col][c];
      b[r] -= factor * b[col];
    }
  }
  return b.map((value, i) => value / a[i][i]);
}

let cache: { key: string; model: FitModel | undefined } | undefined;

/** Geçmişten uyum modelini kurar; yeterli veri yoksa tanımsız döner. */
export function deriveFitModel(history: VideoRecord[]): FitModel | undefined {
  const samples = history.filter(isFitSample).toSorted((a, b) => a.firstSeenAt.localeCompare(b.firstSeenAt));
  const last = samples.at(-1);
  const key = `${samples.length}|${samples[0]?.videoId ?? ""}|${last?.videoId ?? ""}|${last?.lastSeenAt ?? ""}`;
  if (cache?.key === key) return cache.model;
  const model = samples.length < FIT_MIN_SAMPLES ? undefined : trainFitModel(samples);
  cache = { key, model };
  return model;
}

function trainFitModel(samples: VideoRecord[]): FitModel {
  const start = Math.max(10, samples.length - TRAIN_WINDOW);
  const features: FitFeatures[] = [];
  const targets: number[] = [];
  const agg = emptyAggregates();
  for (let index = 0; index < samples.length; index += 1) {
    const video = samples[index];
    if (index >= start) {
      const f = featuresFrom(video, agg, samples.slice(Math.max(0, index - TITLE_WINDOW), index));
      features.push(f);
      targets.push(completionOf(video) - f.base);
    }
    addToAggregates(agg, video);
  }
  // Yeterince örnek yoksa öğrenme yerine öncül; arada ikisi harmanlanır.
  const learned = features.length >= 20
    ? ridge(features.map((f) => [1, f.channel, f.duration, f.title]), targets)
    : undefined;
  const trust = learned ? Math.min(1, features.length / 150) : 0;
  const blend = (index: number, prior: number) => learned ? learned[index] * trust + prior * (1 - trust) : prior;
  const weights: FitWeights = {
    intercept: round(blend(0, PRIOR_WEIGHTS.intercept), 3),
    channel: round(clamp(blend(1, PRIOR_WEIGHTS.channel), 0, 2.5), 3),
    duration: round(clamp(blend(2, PRIOR_WEIGHTS.duration), 0, 2.5), 3),
    title: round(clamp(blend(3, PRIOR_WEIGHTS.title), 0, 1.5), 3),
  };
  const estimates = features.map((f) => estimate(f, weights));
  const residuals = estimates.map((value, i) => Math.abs(targets[i] + features[i].base - value)).toSorted((a, b) => a - b);
  return {
    version: FIT_MODEL_VERSION,
    sampleCount: samples.length,
    weights,
    sortedEstimates: estimates.toSorted((a, b) => a - b),
    margin: round(residuals[Math.floor(residuals.length * 0.8)] ?? 30),
  };
}

/** Yüzdelik dilim: tahmin, eğitimdeki tahminlerin kaçından yüksek? */
function percentile(sorted: number[], value: number): number {
  if (!sorted.length) return 50;
  let low = 0, high = sorted.length;
  while (low < high) { const mid = (low + high) >> 1; if (sorted[mid] < value) low = mid + 1; else high = mid; }
  let equalEnd = low;
  while (equalEnd < sorted.length && sorted[equalEnd] === value) equalEnd += 1;
  return ((low + equalEnd) / 2) / sorted.length * 100;
}

export function predictFit(candidate: Candidate, history: VideoRecord[], model: FitModel): FitPrediction {
  const prior = history.filter(isFitSample).toSorted((a, b) => a.firstSeenAt.localeCompare(b.firstSeenAt));
  const features = fitFeatures(candidate, prior);
  const value = estimate(features, model.weights);
  return {
    score: round(clamp(percentile(model.sortedEstimates, value), 3, 97)),
    estimatedCompletion: round(value),
    margin: model.margin,
    features,
    parts: {
      channel: round(model.weights.channel * features.channel, 1),
      duration: round(model.weights.duration * features.duration, 1),
      title: round(model.weights.title * features.title, 1),
    },
  };
}
