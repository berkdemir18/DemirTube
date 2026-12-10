import { BarChart3, ChevronRight, Clock3, Hash, Layers, Radio, Timer, Users, Wallet } from "lucide-react";
import type { VideoRecord } from "../shared/types";
import { formatDuration } from "../shared/utils";
import { PageHeading } from "./ui";

const sections = [
  ["topics", "Konular", "Hangi konulara gerçekten zaman ayırıyorsun?", Layers],
  ["channels", "Kanallar", "İzlemekten memnun kaldığın kanalları tanı.", Users],
  ["statistics", "İstatistikler", "İzleme süren, tamamlanma ve tekrarların.", BarChart3],
  ["cost", "Zaman maliyeti", "Pişmanlık sinyali veren içeriklere ayırdığın süre.", Wallet],
  ["durations", "Video süresi", "Sana uyan video uzunluklarını keşfet.", Timer],
  ["time", "İzleme saatleri", "Günün ve haftanın izleme ritmini gör.", Clock3],
  ["titles", "Başlıklar", "Seni çeken kelimeler ve karşılanan beklentiler.", Hash],
  ["shorts", "Shorts analizi", "Kısa videoların izleme alışkanlığındaki yeri.", Radio],
] as const;

export function AnalysisHome({ videos }: { videos: VideoRecord[] }) {
  const groups = [
    { title: "Ne izliyorum?", ids: ["topics", "channels", "titles"] },
    { title: "Zamanım nereye gidiyor?", ids: ["statistics", "time", "cost"] },
    { title: "Nasıl izliyorum?", ids: ["durations", "shorts"] },
  ];
  const topics = new Set(videos.flatMap(video => video.topics));
  const query = location.hash.includes("?") ? "?" + location.hash.split("?")[1] : "";
  const total = videos.reduce((sum, video) => sum + video.totalActiveWatchSeconds, 0);
  // iOS Ayarlar düzeni: soru başlığı, altında tek bir gruplu liste. Kart ızgarası yok;
  // her satır simge + ad + tek cümle + ok, satırlar arasında içten başlayan ayırıcı.
  return <div className="analysis-home"><PageHeading title="Analizler" copy="Merak ettiğin soruyu seç, ilgili ekran ayrıntısıyla açılır. Yeni başlıyorsan İstatistikler genel durumu gösterir." />
    <section className="analysis-summary" aria-label="Seçili dönem">
      <strong>{formatDuration(total)}</strong>
      <span>bu dönemde aktif izleme · {videos.length} video · {topics.size} konu</span>
    </section>
    {groups.map(group => <section className="analysis-category" key={group.title} aria-label={group.title}>
      <h2>{group.title}</h2>
      <div className="analysis-list">
        {sections.filter(([id]) => group.ids.includes(id)).map(([id, title, copy, Icon]) =>
          <a className="analysis-row" key={id} href={`#/${id}${query}`}>
            <span className="analysis-icon"><Icon size={17} /></span>
            <span className="analysis-row-copy"><b>{title}</b><small>{copy}</small></span>
            <ChevronRight className="analysis-chevron" size={18} />
          </a>)}
      </div>
    </section>)}
  </div>;
}
