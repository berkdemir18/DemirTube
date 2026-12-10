// DemirTube · bulut senkronunda liste birleştirme (saf, depolamadan bağımsız)
import type { ArchivedWatchlistItem, WatchlistItem } from "../shared/types";

/**
 * İzleme listesini iki cihaz arasında birleştirir. Arşiv kaydı bir "silindi"
 * işaretidir: listeden çıkarılan video buluttaki eski kopyada hâlâ durduğu için
 * düz birleşim onu her senkronda geri getiriyordu. Artık arşivdeki çıkarılma
 * zamanı, listedeki son eklenme/güncellenme zamanından yeniyse video listeye
 * girmez; sonradan yeniden eklenen video ise (daha yeni addedAt) kalır.
 */
export function mergeWatchlists(
  local: { watchlist: WatchlistItem[]; archive: ArchivedWatchlistItem[] },
  remote: { watchlist: WatchlistItem[]; archive: ArchivedWatchlistItem[] }
) {
  const watchlistArchive = mergeLists(local.archive, remote.archive, item => item.removedAt);
  const removedAt = new Map(watchlistArchive.map(item => [item.videoId, item.removedAt]));
  const watchlist = mergeLists(local.watchlist, remote.watchlist, item => item.updatedAt ?? item.addedAt)
    .filter(item => {
      const removed = removedAt.get(item.videoId);
      return !removed || (item.updatedAt ?? item.addedAt) > removed;
    });
  return { watchlist, watchlistArchive };
}

export function mergeLists<T extends { videoId: string }>(local: T[], remote: T[], timestamp: (item: T) => string): T[] {
  const merged = new Map(remote.map(item => [item.videoId, item]));
  for (const item of local) { const previous = merged.get(item.videoId); if (!previous || timestamp(item) >= timestamp(previous)) merged.set(item.videoId, item); }
  return [...merged.values()];
}
