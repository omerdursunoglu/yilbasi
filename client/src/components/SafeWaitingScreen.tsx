import { Home, ShieldCheck, Sparkles } from 'lucide-react';
import type { ModActionInput } from '@yilbasi/shared';
import { soundEngine } from '../lib/soundEngine.js';

interface SafeWaitingScreenProps {
  notice: string | null;
  isMod?: boolean;
  onModAction?: (action: ModActionInput) => Promise<unknown>;
}

export function SafeWaitingScreen({ notice, isMod, onModAction }: SafeWaitingScreenProps) {
  return (
    <div className="pink-stage-card flex flex-col items-center justify-center rounded-3xl p-8 text-center sm:p-10">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#D8F8EA] text-[#0C7A4D]">
        <ShieldCheck className="h-8 w-8" aria-hidden="true" />
      </div>
      <h2 className="font-display text-2xl font-extrabold text-[#240B18] sm:text-3xl">
        Yeni Yıl Bekleme Ekranı
      </h2>
      <p className="mt-2.5 max-w-md text-sm font-semibold leading-relaxed text-[#5F2F48]">
        {notice ?? '2027 Toz Pembe enerjisiyle bir sonraki sahne oyunu hazırlanıyor.'}
      </p>

      {isMod && onModAction ? (
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            void onModAction({ kind: 'back-to-lobby' });
          }}
          className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#C91868] px-6 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#AD1258] active:scale-95"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Lobiye Dön</span>
        </button>
      ) : (
        <div className="mt-6 inline-flex items-center gap-2 rounded-2xl border border-[#C91868]/20 bg-[#FCE9F2] px-4 py-2 text-xs font-extrabold text-[#C91868]">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Ece yeni turu başlatmak üzere</span>
        </div>
      )}
    </div>
  );
}
