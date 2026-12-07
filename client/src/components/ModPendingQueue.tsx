import { Check, ShieldAlert, X } from 'lucide-react';
import { GAME_CATALOG, type ModActionInput, type PendingModerationItem } from '@yilbasi/shared';

interface ModPendingQueueProps {
  items: PendingModerationItem[];
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

export function ModPendingQueue({ items, onModAction }: ModPendingQueueProps) {
  if (items.length === 0) return null;

  return (
    <div className="mb-4 rounded-2xl border border-[#FFD166]/40 bg-[#23143F]/95 p-3.5 shadow-xl">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#FFD166]" />
          <h3 className="font-display text-sm font-bold text-[#FFD166]">
            Ön-Onay Kuyruğu ({items.length})
          </h3>
        </div>
        <span className="text-[11px] text-purple-200/75">Ekrana düşmeden tek tıkla onayla/reddet</span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#120926] p-3"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-purple-200/75">
                <span className="text-[#FF70A6]">{item.nickname}</span>
                <span>•</span>
                <span>{GAME_CATALOG[item.gameId].title}</span>
              </div>
              <p className="mt-1 break-words text-sm font-semibold text-white">{item.text}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  void onModAction({
                    kind: 'moderate-item',
                    itemId: item.id,
                    decision: 'approve',
                  })
                }
                aria-label="Onayla"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#06D6A0] text-[#091A14] font-bold transition hover:brightness-110"
              >
                <Check className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  void onModAction({
                    kind: 'moderate-item',
                    itemId: item.id,
                    decision: 'reject',
                  })
                }
                aria-label="Reddet ve Sansürle"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-rose-600 text-white font-bold transition hover:bg-rose-500"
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
