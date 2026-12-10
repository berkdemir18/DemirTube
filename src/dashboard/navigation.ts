// DemirTube · dashboard navigasyon sözleşmesi
// Sayfa kimlikleri, menü yapısı ve dönem seçicisi gösterilen sayfalar tek yerde
// tanımlanır; hem kabuk (Dashboard.tsx) hem de hash yönlendirmesi bunu kullanır.
import { BarChart3, Clapperboard, History, LayoutDashboard, Newspaper, Settings as SettingsIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type PageId =
  | "analysis" | "overview" | "topics" | "channels" | "statistics" | "cost" | "intelligence" | "journey" | "goals" | "durations"
  | "time" | "titles" | "shorts" | "calendar" | "compare"
  | "watchlist" | "feedback" | "history" | "report" | "capsule" | "media" | "settings";

export type NavChild = [id: PageId, label: string];

export type NavSection = {
  label: string;
  icon: LucideIcon;
  root: PageId;
  children: NavChild[];
};

export const navigationSections: NavSection[] = [
  {
    label: "Bugün",
    icon: LayoutDashboard,
    root: "overview",
    children: [
      ["overview", "Genel bakış"],
      ["intelligence", "Tahmin modeli"],
      ["journey", "Oturumlar"],
      ["goals", "Hedefler"],
      ["watchlist", "Listem"],
    ],
  },
  { label: "Perde", icon: Clapperboard, root: "media", children: [] },
  {
    label: "Analizler",
    icon: BarChart3,
    root: "analysis",
    children: [
      ["analysis", "Tüm analizler"],
      ["topics", "Konular"],
      ["channels", "Kanallar"],
      ["statistics", "İstatistikler"],
      ["cost", "Zaman maliyeti"],
      ["durations", "Video süresi"],
      ["time", "İzleme saatleri"],
      ["titles", "Başlıklar"],
      ["shorts", "Shorts analizi"],
    ],
  },
  {
    label: "Geçmiş",
    icon: History,
    root: "history",
    children: [
      ["history", "İzleme geçmişi"],
      ["calendar", "Takvim"],
      ["feedback", "Geri bildirim"],
    ],
  },
  {
    label: "Raporlar",
    icon: Newspaper,
    root: "report",
    children: [
      ["report", "Haftalık rapor"],
      ["compare", "Karşılaştır"],
      ["capsule", "Kapsül"],
    ],
  },
  { label: "Ayarlar", icon: SettingsIcon, root: "settings", children: [] },
];

/** Üst çubukta dönem seçici ve dönem karşılaştırması gösterilen sayfalar. */
export const periodPages = new Set<PageId>([
  "analysis", "overview", "journey", "topics", "channels", "statistics", "cost", "durations", "time", "titles", "shorts",
]);

const knownPages = new Set<string>(
  navigationSections.flatMap((section) => [section.root, ...section.children.map(([id]) => id)]),
);

export function isPageId(value: string): value is PageId {
  return knownPages.has(value);
}

export function sectionForPage(page: PageId) {
  return navigationSections.find(
    (section) => section.root === page || section.children.some(([id]) => id === page),
  ) ?? navigationSections[0];
}
