import { useEffect } from 'react';
import { Infinity as InfinityIcon, MessageCircle, Pause, Play, Plus, SkipForward } from 'lucide-react';
import type { ActionAck, GamePublicState, ModActionInput } from '@yilbasi/shared';
import { soundEngine } from '../../lib/soundEngine.js';

interface ModStepBarProps {
  game: GamePublicState;
  isPaused: boolean;
  onModAction: (action: ModActionInput) => Promise<ActionAck>;
}

interface StepDescriptor {
  nextLabel: string;
  isManual: boolean;
  canMakeManual: boolean;
  isFinished: boolean;
}

function describeStep(game: GamePublicState): StepDescriptor {
  switch (game.gameId) {
    case 'manifest-arena': {
      const isLast = game.roundNumber >= game.totalRounds;
      return {
        nextLabel:
          game.phase === 'question'
            ? 'Cevabı Aç'
            : isLast
              ? 'Oyunu Bitir & Podyum'
              : 'Sonraki Soruya Geç',
        isManual: game.endsAt === null,
        canMakeManual: game.endsAt !== null,
        isFinished: game.phase === 'finished',
      };
    }
    case 'who-manifested': {
      const isLast =
        game.currentManifest !== null && game.currentManifest.index >= game.currentManifest.total;
      return {
        nextLabel:
          game.phase === 'collecting'
            ? 'Tahmine Geç'
            : game.phase === 'guessing'
              ? 'Sahibini Aç'
              : isLast
                ? 'Oyunu Bitir & Podyum'
                : 'Sonraki Manifeste Geç',
        isManual: game.endsAt === null,
        canMakeManual: game.endsAt !== null,
        isFinished: game.phase === 'finished',
      };
    }
    case 'common-mind': {
      const isLast = game.roundNumber >= game.totalRounds;
      return {
        nextLabel:
          game.phase === 'answering'
            ? 'İncelemeye Geç'
            : game.phase === 'review'
              ? 'Sonuçları Aç'
              : isLast
                ? 'Oyunu Bitir & Podyum'
                : 'Sonraki Tura Geç',
        isManual: game.endsAt === null,
        canMakeManual: game.endsAt !== null,
        isFinished: game.phase === 'finished',
      };
    }
    case 'emoji-cipher': {
      const isLast = game.roundNumber >= game.totalRounds;
      return {
        nextLabel:
          game.phase === 'narrator-picking'
            ? 'Turu Geç & Cevabı Aç'
            : game.phase === 'guessing'
              ? 'Cevabı Aç'
              : isLast
                ? 'Oyunu Bitir & Podyum'
                : 'Sonraki Tura Geç',
        isManual: game.endsAt === null,
        canMakeManual: game.endsAt !== null,
        isFinished: game.phase === 'finished',
      };
    }
    case 'who-among-us': {
      const isLast = game.roundNumber >= game.totalRounds;
      return {
        nextLabel:
          game.phase === 'voting'
            ? 'Sonucu Aç'
            : isLast
              ? 'Oyunu Bitir & Podyum'
              : 'Sonraki Soruya Geç',
        isManual: game.endsAt === null,
        canMakeManual: game.endsAt !== null,
        isFinished: game.phase === 'finished',
      };
    }
    case 'midnight-panic': {
      const isLast = game.roundNumber >= game.totalRounds;
      const isRoundOver = game.phase === 'round-over';
      return {
        nextLabel:
          game.phase === 'playing'
            ? 'Turu Bitir & Puanla'
            : isLast
              ? 'Oyunu Bitir & Podyum'
              : 'Sonraki Tura Geç',
        isManual: isRoundOver && game.roundOverEndsAt === null,
        canMakeManual: isRoundOver && game.roundOverEndsAt !== null,
        isFinished: game.phase === 'finished',
      };
    }
  }
}

export function ModStepBar({ game, isPaused, onModAction }: ModStepBarProps) {
  const step = describeStep(game);

  useEffect(() => {
    if (step.isFinished) return;
    const handleKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        soundEngine.playPop();
        void onModAction({ kind: 'toggle-pause', paused: !isPaused });
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        soundEngine.playChime();
        void onModAction({ kind: 'next-step' });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [step.isFinished, isPaused, onModAction]);

  if (step.isFinished) return null;

  return (
    <div className="pink-card rounded-2xl border-[#C91868]/25 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {step.isManual ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#D8F8EA] px-3 py-1.5 text-xs font-extrabold text-[#06472C]">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Sohbet Modu: Geçmeniz bekleniyor
            </span>
          ) : (
            <span className="text-xs font-extrabold text-[#5F2F48]">Süre Kontrolü:</span>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({ kind: 'adjust-timer', deltaSec: 15 });
            }}
            className="font-scoreboard inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-extrabold text-[#240B18] transition hover:border-[#C91868] active:scale-95"
            title="Mevcut süreye +15 saniye ekle"
          >
            <Plus className="h-3.5 w-3.5 text-[#C91868]" aria-hidden="true" /> 15s
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({ kind: 'adjust-timer', deltaSec: 30 });
            }}
            className="font-scoreboard inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-extrabold text-[#240B18] transition hover:border-[#C91868] active:scale-95"
            title="Mevcut süreye +30 saniye ekle"
          >
            <Plus className="h-3.5 w-3.5 text-[#C91868]" aria-hidden="true" /> 30s
          </button>

          {step.canMakeManual && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                void onModAction({ kind: 'adjust-timer', makeManual: true });
              }}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#0C7A4D]/30 bg-[#D8F8EA] px-3 text-xs font-extrabold text-[#06472C] transition hover:brightness-95 active:scale-95"
              title="Sayacı durdurup moderatör geçişli sohbet moduna al"
            >
              <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" /> Süresiz Yap
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({ kind: 'toggle-pause', paused: !isPaused });
            }}
            title="Kısayol: Boşluk (Space)"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C91868]/20 bg-white px-3.5 text-xs font-extrabold text-[#240B18] transition hover:border-[#C91868] active:scale-95"
          >
            {isPaused ? (
              <Play className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isPaused ? 'Devam' : 'Duraklat'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playChime();
              void onModAction({ kind: 'next-step' });
            }}
            title="Kısayol: N"
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold uppercase tracking-wider transition active:scale-95 ${
              step.isManual
                ? 'bg-[#C5DF3A] text-[#1A2603] shadow-sm'
                : 'bg-[#C91868] text-white shadow-sm hover:bg-[#AD1258]'
            }`}
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
            <span>{step.nextLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
