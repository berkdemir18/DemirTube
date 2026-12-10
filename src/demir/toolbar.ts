// DemirTube · araç çubuğu Demir'i (service worker)
//
// Eklenti ikonu Demir'in kafasına döner; rozet bugünkü dakikayı, rengi bütçe
// durumunu gösterir: gri bütçe içi, amber %80 sonrası, kırmızı aşım. İpucu
// metninde Demir'in o anki lafı yazar. DEMIR_ENABLED=false iken hiçbir şey
// yapmaz ve manifest'teki eski ikon kalır.
import { DEMIR_ENABLED } from "./assets";
import { demirLine } from "./lines";
import type { BudgetState } from "../shared/types";

let iconSet = false;

export async function updateDemirToolbar(state: BudgetState) {
  if (!DEMIR_ENABLED || !chrome.action) return;
  try {
    if (!iconSet) {
      await chrome.action.setIcon({
        path: { 16: "demir/icon-16.png", 32: "demir/icon-32.png", 48: "demir/icon-48.png", 128: "demir/icon-128.png" }
      });
      iconSet = true;
    }
    const minutes = Math.round(state.seconds / 60);
    const budgetOn = state.budgetMinutes > 0;
    const text = minutes <= 0 ? "" : state.exceeded ? `+${Math.min(999, minutes - state.budgetMinutes)}` : String(Math.min(9999, minutes));
    const color = state.exceeded ? "#D64534" : budgetOn && state.percent >= 80 ? "#E89A1C" : "#3A3936";
    await chrome.action.setBadgeText({ text });
    await chrome.action.setBadgeBackgroundColor({ color });
    chrome.action.setBadgeTextColor?.({ color: "#F7F2EF" });
    await chrome.action.setTitle({
      title: `DemirTube · Demir: ${demirLine({ activeSeconds: state.seconds, budgetMinutes: state.budgetMinutes, budgetPercent: state.percent })}`
    });
  } catch {
    // İkon güncellenemezse eklentinin işi aksamaz; bir sonraki kontrolde tekrar denenir.
  }
}

/** Bildirimlerin ikonu: bayrak açıksa Demir, değilse eski marka ikonu. */
export function notificationIcon() {
  return chrome.runtime.getURL(DEMIR_ENABLED ? "demir/icon-128.png" : "icon-128.png");
}
