// DemirTube · grafik paleti
//
// Recharts SVG öznitelikleri CSS değişkeni okuyabiliyor (fill="var(--x)"),
// bu yüzden renkler doğrudan görünüm sistemindeki token'lara bağlı: açık/koyu
// temada kendiliğinden değişiyor. Değerler styles/12-system.css → --series-*.
//
// Tek vurgu kuralı: kategorik seriler vurgunun tonları ve grilerden oluşur.
// Ayırt edilebilirlik renk tonundan değil açıklıktan gelir; ilk seri hep vurgu.
export const chartSeries = [
  "var(--series-1)",
  "var(--series-2)",
  "var(--series-3)",
  "var(--series-4)",
  "var(--series-5)",
  "var(--series-6)",
];

/** Tek serili grafiklerin ana rengi. */
export const chartAccent = chartSeries[0];
/** İkincil seri (karşılaştırma, önceki dönem, ortalama çizgisi). */
export const chartMuted = "var(--series-muted)";
/** Izgara çizgisi ve eksen; zeminden ayrılır ama okumayı bölmez. */
export const chartGrid = "var(--chart-grid)";
export const chartAxis = "var(--ink-muted)";
/** Grafik ipucu balonu: sistemdeki açılır pencerelerle aynı. */
export const chartTooltipStyle = {
  background: "var(--surface-raised)",
  border: "0",
  borderRadius: 10,
  boxShadow: "var(--shadow-float)",
  color: "var(--ink)",
  fontSize: 12,
};
export const chartCursor = { fill: "var(--fill)" };
