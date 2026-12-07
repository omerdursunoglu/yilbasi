import { Check, Eye, EyeOff, ShieldAlert, X } from 'lucide-react';
import { GAME_CATALOG, type ModActionInput, type PendingModerationItem } from '@yilbasi/shared';
import { soundEngine } from '../lib/soundEngine.js';

interface ModPendingQueueProps {
  items: PendingModerationItem[];
  cameraSafeMode: boolean;
  onDisableCameraSafe: () => void;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

export function ModPendingQueue({
  items,
  cameraSafeMode,
  onDisableCameraSafe,
  onModAction,
}: ModPendingQueueProps) {
  if (items.length === 0) return null;

  if (cameraSafeMode) {
    return (
      <div className="stage-panel mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
          <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Kamera Gizliliği Açık — <strong className="font-scoreboard">{items.length}</strong> mesaj bekliyor
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            onDisableCameraSafe();
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FCE6F0] px-3 text-xs font-extrabold text-[#C91868] transition hover:bg-[#FAD6E7] dark:bg-[#3B1A2D] dark:text-[#FF6BB0] dark:hover:bg-[#4A2038]"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          <span>Göster</span>
        </button>
      </div>
    );
  }

  return (
    <div className="stage-surface mb-4 rounded-[24px] p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <h3 className="font-display text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            Ön-Onay Kuyruğu ({items.length})
          </h3>
        </div>
        <span className="text-xs font-semibold text-[#7D4B65] dark:text-[#B488A0]">
          Yayına düşmeden onayla veya reddet
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-2xl bg-[#FDF2F7] p-3 dark:bg-[#2B1422]"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#7D4B65] dark:text-[#B488A0]">
                <span className="text-[#C91868] dark:text-[#FF6BB0]">{item.nickname}</span>
                <span>•</span>
                <span>{GAME_CATALOG[item.gameId]?.title ?? item.gameId}</span>
              </div>
              <p className="mt-0.5 break-words text-sm font-bold text-[#240B18] dark:text-[#FCEEF5]">
                {item.text}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playChime();
                  void onModAction({
                    kind: 'moderate-item',
                    itemId: item.id,
                    decision: 'approve',
                  });
                }}
                aria-label={`${item.nickname} mesajını onayla`}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#0C7A4D] text-white transition hover:brightness-110 active:scale-95"
              >
                <Check className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playRemove();
                  void onModAction({
                    kind: 'moderate-item',
                    itemId: item.id,
                    decision: 'reject',
                  });
                }}
                aria-label={`${item.nickname} mesajını reddet`}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#C81E3D] text-white transition hover:bg-[#A81631] active:scale-95"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
