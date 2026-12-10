import { X } from "lucide-react";
import { sendMessage } from "../shared/messages";
import type { LeaveReason } from "../shared/types";
import { DEMIR_ENABLED, demirPose } from "../demir/assets";
import { shadowTokens } from "./ui-tokens";

const reasons: Array<[LeaveReason, string]> = [
  ["answer_found", "Aradığım cevabı buldum"],
  ["already_knew", "Zaten biliyordum"],
  ["no_time", "Vaktim kalmadı"],
  ["misleading_title", "Başlık yanıltıcıydı"],
  ["too_long", "Video çok uzundu"],
  ["repetitive", "İçerik kendini tekrarladı"],
  ["not_interesting", "Konu ilgimi çekmedi"],
  ["presentation", "Sunumu sevmedim"],
  ["accidental", "Yanlışlıkla açtım"],
  ["watch_later", "Daha sonra izleyeceğim"],
  ["other", "Başka bir neden"]
];

export function LeavePrompt({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const choose = async (reason: LeaveReason) => {
    await sendMessage({ type: "SET_LEAVE_REASON", sessionId, reason }).catch(() => undefined);
    onClose();
  };
  return <aside className={`dt-leave ${DEMIR_ENABLED ? "has-demir" : ""}`} aria-label="Videodan neden ayrıldın?">
    {DEMIR_ENABLED ? <img className="dt-demir-peek" src={demirPose("peek")} alt="" draggable={false} /> : null}
    <header><strong>Neden ayrıldın?</strong><button aria-label="Kapat" onClick={onClose}><X size={14}/></button></header>
    <p>İstersen tek dokunuşla sistemi düzeltebilirsin.</p>
    <div>{reasons.map(([value, label]) => <button key={value} onClick={() => choose(value)}>{label}</button>)}</div>
    <button className="dismiss" onClick={onClose}>Şimdi değil</button>
  </aside>;
}

export const leavePromptCss = `${shadowTokens}
  :host{all:initial;position:fixed;right:18px;bottom:18px;z-index:2147483647}
  *{box-sizing:border-box}.dt-leave{width:min(340px,calc(100vw - 24px));padding:14px;border:1px solid var(--dt-border);border-radius:12px;background:var(--dt-surface);color:var(--dt-text);font:13px/1.4 var(--dt-font);box-shadow:0 16px 50px #0008}
  header{display:flex;justify-content:space-between;align-items:center}header strong{font-size:15px}button{border:1px solid var(--dt-border);border-radius:7px;background:var(--dt-surface);color:var(--dt-text);padding:7px 9px;cursor:pointer}header button{padding:5px;display:grid}.dt-leave p{color:var(--dt-muted);margin:6px 0 10px}.dt-leave>div{display:flex;flex-wrap:wrap;gap:6px}.dt-leave>div button:hover,.dt-leave>div button:focus{border-color:var(--dt-tint);background:color-mix(in srgb,var(--dt-tint) 11%,transparent);outline:none}.dismiss{display:block;margin:9px 0 0 auto;background:transparent;border:0;color:var(--dt-muted)}
  .dt-leave.has-demir{position:relative;margin-top:44px}.dt-demir-peek{position:absolute;left:18px;bottom:calc(100% - 8px);width:76px;height:auto;pointer-events:none}
`;
