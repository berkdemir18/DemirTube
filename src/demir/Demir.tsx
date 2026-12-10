// DemirTube · Demir maskotu (deneme)
//
// Berk'in maskotu Demir boş ekranlarda, hata ve açılış ekranlarında, tanıtımda,
// sidebar'da, sayfa başlıklarında, popup'ta ve YouTube üstündeki kartlarda
// görünür. Görseller public/demir altında, saydam WebP. Deneme beğenilmezse
// assets.ts içinde DEMIR_ENABLED=false yapmak her yeri eski haline döndürür;
// tamamen kaldırmak için src/demir, public/demir ve <Demir…> kullanımlarını
// silmek yeterli.
import { useEffect, useState } from "react";
import { DEMIR_ENABLED, demirAvatar, demirPose, type DemirMood, type DemirPose } from "./assets";
import "./demir.css";

export { DEMIR_ENABLED, demirAvatar, demirPose };
export type { DemirMood, DemirPose };

const emptyPoses: DemirPose[] = ["shrug", "tea", "arms-crossed", "asleep", "laptop", "idle"];

/** Aynı metin her render'da aynı pozu alsın; ekran açıkken Demir zıplamasın. */
function pickPose(seed: string): DemirPose {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return emptyPoses[Math.abs(hash) % emptyPoses.length];
}

export function DemirEmptyArt({ seed }: { seed: string }) {
  const pose = pickPose(seed);
  return <img className={`demir-empty-art pose-${pose}`} src={demirPose(pose)} alt="" aria-hidden="true" draggable={false} />;
}

/** Hata, açılış, tanıtım ve sayfa başlıklarında kullanılan tek pozlu görsel. */
export function DemirArt({ pose, className = "" }: { pose: DemirPose; className?: string }) {
  return <img className={`demir-art pose-${pose} ${className}`} src={demirPose(pose)} alt="" aria-hidden="true" draggable={false} />;
}

export function DemirErrorArt() {
  return <DemirArt pose="facepalm" className="demir-error-art" />;
}

const sidebarLines = [
  "Çay demlendi.",
  "Bugün kaç saat oldu?",
  "Bir video daha deme.",
  "Shorts mı? Ciddi misin.",
  "Ben buradayım, izliyorum.",
  "Bütçe dediğin şey vardı.",
  "Kalk biraz yürü.",
];

/** Sidebar'ın altındaki kartın kenarında oturan Demir. Tıklayınca bir laf eder. */
export function DemirSidebarBuddy({ firstLine }: { firstLine?: string }) {
  const [line, setLine] = useState<string>();
  const [usedFirst, setUsedFirst] = useState(false);
  // Dashboard açılınca Demir bugünkü veriye bir kez yorum yapar, sonra susar.
  useEffect(() => {
    if (!firstLine) return;
    setLine(firstLine);
    setUsedFirst(true);
    const timer = window.setTimeout(() => setLine(undefined), 5200);
    return () => window.clearTimeout(timer);
  }, [firstLine]);
  const say = () => {
    if (firstLine && !usedFirst) {
      setUsedFirst(true);
      setLine(firstLine);
      window.setTimeout(() => setLine(undefined), 4200);
      return;
    }
    const next = sidebarLines[Math.floor(Math.random() * sidebarLines.length)];
    setLine(next === line ? sidebarLines[(sidebarLines.indexOf(next) + 1) % sidebarLines.length] : next);
    window.setTimeout(() => setLine(undefined), 2600);
  };
  return (
    <button type="button" className="demir-buddy" onClick={say} aria-label="Demir'i dürt">
      {line ? <span className="demir-bubble" role="status">{line}</span> : null}
      <img src={demirPose("sit-edge")} alt="" draggable={false} />
    </button>
  );
}

/** Popup'taki bugünkü duruma göre Demir'in yüzü. */
export function popupMood(activeSeconds: number, budgetState: "off" | "safe" | "near" | "over"): { mood: DemirMood; label: string } {
  if (!activeSeconds) return { mood: "uyuyor", label: "Demir: bugün daha başlamadın" };
  if (budgetState === "over") return { mood: "kizgin", label: "Demir: bütçeyi aştın" };
  if (budgetState === "near") return { mood: "supheli", label: "Demir: sınıra yaklaştın" };
  return { mood: "bezgin", label: "Demir: idare eder" };
}

export function DemirAvatar({ mood, label, size = 40 }: { mood: DemirMood; label: string; size?: number }) {
  return <img className="demir-avatar" src={demirAvatar(mood)} alt={label} title={label} width={size} height={size} draggable={false} />;
}
