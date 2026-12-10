// DemirTube · Demir maskotu görsel adresleri
//
// CSS içermez; YouTube'a enjekte edilen içerik betikleri de (esbuild) bunu
// kullanır. Eklenti sayfalarında ve içerik betiğinde chrome.runtime.getURL,
// Vite geliştirme sunucusunda kök yol kullanılır. YouTube'dan erişim için
// manifest'te web_accessible_resources: demir/* tanımlı.

export const DEMIR_ENABLED = true;

export type DemirPose =
  | "shrug" | "arms-crossed" | "tea" | "facepalm" | "asleep" | "laptop"
  | "sit-edge" | "peek" | "idle" | "thumbs-up" | "wave" | "point-left" | "card" | "goal";

export type DemirMood =
  | "bezgin" | "bu-ne" | "sirit" | "supheli" | "uyuyor" | "saskin" | "kizgin" | "gol";

function demirUrl(file: string) {
  if (typeof chrome !== "undefined" && chrome.runtime?.id && chrome.runtime.getURL) {
    return chrome.runtime.getURL(`demir/${file}`);
  }
  return `/demir/${file}`;
}

export const demirPose = (pose: DemirPose) => demirUrl(`pose-${pose}.webp`);
export const demirAvatar = (mood: DemirMood) => demirUrl(`avatar-${mood}.webp`);

/** Video paneli: uyum puanına göre Demir'in yüzü. */
export function scoreMood(score: number | null, failed: boolean): { mood: DemirMood; label: string } {
  if (failed) return { mood: "kizgin", label: "Demir: puanlama patladı" };
  if (score === null) return { mood: "supheli", label: "Demir: bakıyorum…" };
  if (score >= 70) return { mood: "sirit", label: "Demir: bu iyi, izle" };
  if (score >= 45) return { mood: "bezgin", label: "Demir: idare eder" };
  return { mood: "bu-ne", label: "Demir: bu ne la" };
}
