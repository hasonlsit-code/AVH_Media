"use client";

import React, { useEffect, useState } from "react";
import { Check, Coins, Sparkles, Volume2 } from "lucide-react";
import { soundEngine } from "@/games/audio";
import { getAvatarMeta } from "@/server/shopCatalog";
import { usePlayer } from "@/components/PlayerContext";
import { AvatarBadge, TitleTag } from "@/components/AvatarBadge";
import type { ShopCategory, ShopItem } from "@/types/game";

const CATEGORIES: { id: ShopCategory; label: string }[] = [
  { id: "frame", label: "Khung Avatar" },
  { id: "title", label: "Danh Hiệu" },
  { id: "sound", label: "Âm Thanh Phím" },
  { id: "avatar", label: "Avatar Cao Cấp" },
  { id: "pve", label: "Trang Bị PvE" },
];

const RARITY_STYLES: Record<string, string> = {
  common: "text-slate-300 border-slate-500/30 bg-slate-500/10",
  rare: "text-cyan-300 border-cyan-400/35 bg-cyan-500/10",
  epic: "text-violet-300 border-violet-400/40 bg-violet-500/15",
  mythic: "text-amber-300 border-amber-400/45 bg-amber-500/15",
};

const RARITY_LABELS: Record<string, string> = {
  common: "Phổ thông",
  rare: "Hiếm",
  epic: "Sử thi",
  mythic: "Thần thoại",
};

export default function ShopPage() {
  const { player, setPlayer, openAuthModal } = usePlayer();
  const [cat, setCat] = useState<ShopCategory>("frame");
  const [items, setItems] = useState<ShopItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/shop", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { items?: ShopItem[] }) => setItems(d.items || []));
  }, []);

  const ownedMap = new Map(
    (player?.inventory || []).map((i) => [i.itemId, i.upgradeLevel])
  );

  const act = async (action: "buy" | "equip" | "upgrade", itemId: string) => {
    if (!player) {
      openAuthModal("guest");
      return;
    }
    setBusyId(itemId);
    setNotice(null);
    const res = await fetch("/api/shop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, itemId }),
    });
    const data = (await res.json()) as {
      player?: typeof player;
      error?: string;
      spent?: number;
    };
    setBusyId(null);
    if (!res.ok || !data.player) {
      setNotice({ text: data.error || "Thao tác thất bại.", ok: false });
      return;
    }
    setPlayer(data.player);
    soundEngine.playAccept();
    setNotice({
      text: action === "equip" ? "Đã trang bị!" : `Thành công! (-${data.spent || 0} Xu)`,
      ok: true,
    });
  };

  const filtered = items.filter((i) => i.category === cat);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-white">
            Cửa Hàng &amp; Trang Bị
          </h1>
          <p className="text-sm text-slate-400">
            Đồ trang trí hiển thị ở mọi chế độ. Trang bị PvE chỉ tăng sức mạnh khi chơi Solo &amp; Boss Raid (Rank luôn công bằng 100%).
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-4 py-2 font-mono-code text-base font-bold text-amber-300">
          <Coins className="h-5 w-5" />
          {(player?.coins ?? 0).toLocaleString()} Xu
        </div>
      </div>

      {player && (
        <div className="avh-card flex flex-wrap items-center gap-4 rounded-3xl p-5">
          <AvatarBadge
            avatarId={player.avatarId}
            accentColor={player.accentColor}
            frameId={player.frameId}
            size="lg"
          />
          <div>
            <div className="font-display text-xl font-bold text-white">{player.displayName}</div>
            <TitleTag titleId={player.titleId} />
          </div>
          <div className="ml-auto flex flex-wrap gap-2 text-xs">
            <span className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-rose-200">
              Sát thương Boss: <strong>{Math.round(player.pveBonuses.bossDmgMultiplier * 100)}%</strong>
            </span>
            <span className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-amber-200">
              Thưởng PvE: <strong>{Math.round(player.pveBonuses.rewardMultiplier * 100)}%</strong>
            </span>
            <span className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-200">
              Khiên Solo: <strong>+{player.pveBonuses.extraHp} HP</strong>
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => { setCat(c.id); setNotice(null); }}
            className={`rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
              cat === c.id
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                : "border-white/10 bg-slate-900/60 text-slate-400 hover:text-white"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
            notice.ok
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
              : "border-rose-400/40 bg-rose-500/15 text-rose-300"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const isOwned = Boolean(item.isDefault) || ownedMap.has(item.id);
          const curLv = ownedMap.get(item.id) || 0;
          const equipped =
            (item.category === "frame" && player?.frameId === item.id) ||
            (item.category === "title" && player?.titleId === item.id) ||
            (item.category === "sound" && player?.soundPack === item.id) ||
            (item.category === "avatar" && player?.avatarId === item.previewValue);
          const nextCost =
            item.category === "pve"
              ? item.upgradeCosts?.[curLv] ?? item.cost
              : item.cost;
          const maxed = item.category === "pve" && curLv >= (item.maxLevel || 5);

          return (
            <div key={item.id} className="avh-card flex flex-col justify-between rounded-3xl p-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${RARITY_STYLES[item.rarity]}`}>
                    {RARITY_LABELS[item.rarity]}
                  </span>
                  {item.category === "pve" && (
                    <span className="font-mono-code text-xs font-bold text-cyan-300">
                      Cấp {curLv} / {item.maxLevel || 5}
                    </span>
                  )}
                </div>

                <div className="flex h-20 items-center justify-center rounded-2xl border border-white/5 bg-slate-950/70">
                  {item.category === "frame" && (
                    <AvatarBadge
                      avatarId={player?.avatarId || "cyber-fox"}
                      accentColor={player?.accentColor}
                      frameId={item.id}
                      size="md"
                    />
                  )}
                  {item.category === "title" && (
                    <span className="font-display text-lg font-bold uppercase tracking-wider text-amber-300">
                      {item.previewValue}
                    </span>
                  )}
                  {item.category === "sound" && (
                    <button
                      type="button"
                      onClick={() => soundEngine.playKey(item.id)}
                      className="flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      <Volume2 className="h-4 w-4" /> Nghe thử âm phím
                    </button>
                  )}
                  {item.category === "avatar" && item.previewValue && (
                    <AvatarBadge
                      avatarId={item.previewValue}
                      accentColor={getAvatarMeta(item.previewValue).defaultColor}
                      size="lg"
                    />
                  )}
                  {item.category === "pve" && (
                    <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                      <Sparkles className="h-5 w-5" /> {item.statLabel}
                    </div>
                  )}
                </div>

                <div>
                  <div className="font-display text-lg font-bold text-white">{item.name}</div>
                  <p className="text-xs text-slate-400">{item.description}</p>
                </div>
              </div>

              <div className="mt-4">
                {item.category === "pve" ? (
                  <button
                    type="button"
                    disabled={maxed || busyId === item.id}
                    onClick={() => act("upgrade", item.id)}
                    className={`w-full rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                      maxed
                        ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                        : "bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 hover:brightness-110 disabled:opacity-50"
                    }`}
                  >
                    {maxed ? "Đã tối đa" : `Nâng cấp (${nextCost} Xu)`}
                  </button>
                ) : equipped ? (
                  <div className="flex w-full items-center justify-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-300">
                    <Check className="h-4 w-4" /> Đang trang bị
                  </div>
                ) : isOwned ? (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => act("equip", item.id)}
                    className="w-full rounded-xl border border-cyan-400/40 bg-cyan-500/15 py-2.5 text-xs font-bold uppercase tracking-wider text-cyan-200 hover:bg-cyan-500 hover:text-slate-950"
                  >
                    Trang bị
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => act("buy", item.id)}
                    className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-950 hover:brightness-110 disabled:opacity-50"
                  >
                    Mua • {item.cost} Xu
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
