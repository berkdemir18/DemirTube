// DemirTube · Demir'in ağzı
//
// Popup'ta, sidebar'da ve araç çubuğu ipucunda Demir'in söylediği tek cümle,
// bugünkü veriden seçilir. Saf fonksiyon: popup (Vite) ve service worker
// (esbuild) aynı kodu kullanır. Öncelik sırası önemli: en dikkat isteyen durum
// (gece yarısı, bütçe aşımı) önce konuşur.

export type DemirLineInput = {
  activeSeconds: number;
  budgetMinutes: number;
  budgetPercent: number;
  shortsPercent?: number;
  deltaPercent?: number;
  streakDays?: number;
  topTopic?: string;
  now?: Date;
};

export function demirLine(input: DemirLineInput): string {
  const minutes = Math.round(input.activeSeconds / 60);
  const hour = (input.now ?? new Date()).getHours();
  const budgetOn = input.budgetMinutes > 0;

  if (!input.activeSeconds) {
    return hour >= 22 || hour < 5 ? "Bugün hiç açmadın. Böyle devam, yat uyu." : "Bugün daha açmadın bile. Aferin.";
  }
  if (hour >= 1 && hour < 5) return `Saat ${hour}. ${minutes} dk oldu. Yarın ders yok mu?`;
  if (budgetOn && input.budgetPercent >= 100) {
    const over = Math.max(1, minutes - input.budgetMinutes);
    return `Bütçeyi ${over} dk aştın. Ben bir şey demiyorum.`;
  }
  if (budgetOn && input.budgetPercent >= 80) {
    return `${Math.max(1, input.budgetMinutes - minutes)} dk kaldı. "Son video" dediğin ne kadar sürüyor?`;
  }
  if ((input.shortsPercent ?? 0) >= 50 && minutes >= 10) return `Sürenin %${Math.round(input.shortsPercent ?? 0)}'i Shorts. Ciddi misin?`;
  if ((input.deltaPercent ?? 0) >= 60) return `Normalden %${Math.round(input.deltaPercent ?? 0)} fazla. Hayırdır?`;
  if ((input.deltaPercent ?? 0) <= -40) return "Ortalamanın altındasın. Bunu deftere yazıyorum.";
  if ((input.streakDays ?? 0) >= 7) return `${input.streakDays} gündür ara vermedin. Bir gün ver bari.`;
  if (input.topTopic) return `Bugün ${input.topTopic} günü. ${minutes} dk, idare eder.`;
  return `${minutes} dk. İdare eder.`;
}
