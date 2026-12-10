// DemirTube · YouTube sayfasına eklediğimiz bütün öğeler
//
// Eklenti güncellenince ya da yeniden yüklenince açık YouTube sekmelerine
// içerik betiği tekrar enjekte edilir. Eski kopyanın bıraktığı öğeler
// silinmezse sayfada iki tane kalır (eskisi ölü düğmelerle) ve eski <style>
// etiketleri yerinde durduğu için yeni betik "stil zaten var" deyip yeni
// tasarımı hiç uygulamaz. Yeni bir öğe ekleyen her kod id'sini buraya yazmalı.
export const INJECTED_ELEMENT_SELECTORS = [
  "#demirtube-panel-host",
  "#demirtube-player-hud",
  "#demirtube-player-overlay",
  "#demirtube-overlay-styles",
  "#demirtube-shorts-dock",
  "#demirtube-budget-guard",
  "#demirtube-leave-host",
  "#demirtube-channel-badge",
  "#demirtube-channel-badge-styles",
  "#demirtube-filter-bar",
  "#demirtube-filter-bar-styles",
  "#demirtube-feed-styles",
  "#demirtube-history-report",
  ".demirtube-feed-analysis",
  ".dt-feed-mini-summary",
];
