export type DataLevel = {
  level: number;
  label: string;
  tagline: string;
  /** Sonraki seviye için gereken toplam video; son seviyede undefined. */
  nextAt?: number;
  /** Mevcut seviye içindeki ilerleme (0-100). */
  progress: number;
};

const LEVELS: Array<{ min: number; label: string; tagline: string }> = [
  { min: 0, label: "Yeni başladı", tagline: "İlk videoların kaydediliyor; tahmin için henüz erken." },
  { min: 5, label: "Öğreniyor", tagline: "Kaba karşılaştırmalar yapılabiliyor, tahminler oynak." },
  { min: 20, label: "Şekilleniyor", tagline: "Puanlar artık kendi geçmişine dayanıyor." },
  { min: 50, label: "Oturdu", tagline: "Kanal, konu ve süre kalıpların netleşti." },
  { min: 120, label: "Güvenilir", tagline: "Tahminler gerçek davranışınla düzeltiliyor." },
  { min: 300, label: "Olgun", tagline: "300+ video: model ağırlıklarını kendi geçmişinden öğreniyor." }
];

/** Toplam izlenen video sayısından veri olgunluk seviyesini üretir. */
export function dataLevel(videoCount: number): DataLevel {
  let index = 0;
  LEVELS.forEach((entry, i) => { if (videoCount >= entry.min) index = i; });
  const current = LEVELS[index];
  const next = LEVELS[index + 1];
  const progress = next
    ? Math.min(100, Math.round(((videoCount - current.min) / (next.min - current.min)) * 100))
    : 100;
  return { level: index + 1, label: current.label, tagline: current.tagline, nextAt: next?.min, progress };
}
