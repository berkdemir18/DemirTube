// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

const pending: Array<(value: unknown) => void> = [];
vi.mock("../src/shared/messages", () => ({
  isExtensionContextInvalidated: () => false,
  sendMessage: () => new Promise((resolve) => pending.push(resolve)),
}));

const stats = {
  videoCount: 12, averageCompletion: 0.21, averageRegret: 37, totalWatchSeconds: 1620,
  completedCount: 0, repeatCount: 3, longFormCompletion: 0.04, longFormCount: 1,
  shortEarlyExitCount: 0, shortCount: 0,
};

describe("kanal karnesi", () => {
  beforeEach(() => {
    pending.length = 0;
    vi.resetModules(); // her test yeni bir betik kopyası gibi başlar
    history.replaceState(null, "", "/@webteknotv");
    document.body.innerHTML = "<yt-page-header-renderer><h1>webtekno</h1></yt-page-header-renderer>";
  });

  it("veri beklenirken ikinci yerleştirme başlarsa sayfada tek karne kalır", async () => {
    const { mountChannelBadge } = await import("../src/content/channel-report-badge");
    // YouTube gezinme olayı ile sayfa yüklenmesi üst üste gelir: iki çağrı da
    // yanıt gelmeden "karne yok" görür. Eskiden ikisi de ekliyordu.
    const first = mountChannelBadge();
    const second = mountChannelBadge();
    await vi.waitFor(() => expect(pending).toHaveLength(2));
    pending.forEach((resolve) => resolve(stats));
    await Promise.all([first, second]);

    expect(document.querySelectorAll("#demirtube-channel-badge")).toHaveLength(1);
  });

  it("eski betik kopyasından kalan karneyi de temizler", async () => {
    const stale = document.createElement("section");
    stale.id = "demirtube-channel-badge";
    document.querySelector("yt-page-header-renderer")!.append(stale);
    const { mountChannelBadge } = await import("../src/content/channel-report-badge");
    const run = mountChannelBadge();
    await vi.waitFor(() => expect(pending).toHaveLength(1));
    pending[0](stats);
    await run;

    const badges = document.querySelectorAll("#demirtube-channel-badge");
    expect(badges).toHaveLength(1);
    expect(badges[0]).not.toBe(stale);
  });
});
