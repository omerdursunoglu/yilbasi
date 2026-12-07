import { Check, ShieldAlert, X } from 'lucide-react';
import { GAME_CATALOG, type ModActionInput, type PendingModerationItem } from '@yilbasi/shared';
import { soundEngine } from '../lib/soundEngine.js';

interface ModPendingQueueProps {
  items: PendingModerationItem[];
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

export function ModPendingQueue({ items, onModAction }: ModPendingQueueProps) {
  if (items.length === 0) return null;

  return (
    <div className="mb-4 rounded-2xl border border-[#F4C95D]/40 bg-[#18181F] p-4 shadow-xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#F4C95D]" />
          <h3 className="font-display text-sm font-extrabold text-[#F4C95D]">
            Ön-Onay Kuyruğu ({items.length})
          </h3>
        </div>
        <span className="text-[11px] text-[#B8B4AC]">
          Yayına düşmeden tek dokunuşla onayla veya reddet
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-3"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#B8B4AC]">
                <span className="text-[#C8FF00]">{item.nickname}</span>
                <span>•</span>
                <span>{GAME_CATALOG[item.gameId].title}</span>
              </div>
              <p className="mt-1 break-words text-sm font-semibold text-[#F8F5EE]">{item.text}</p>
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
                aria-label="Onayla"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#22E58B] font-bold text-[#08080A] transition hover:brightness-110 active:scale-95"
              >
                <Check className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  void onModAction({
                    kind: 'moderate-item',
                    itemId: item.id,
                    decision: 'reject',
                  });
                }}
                aria-label="Reddet ve Sansürle"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#FF2E54] font-bold text-[#F8F5EE] transition hover:brightness-110 active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
