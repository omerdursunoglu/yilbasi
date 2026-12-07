import { Infinity as InfinityIcon, MessageCircle, Pause, Play, Plus, SkipForward } from 'lucide-react';
import type { ActionAck, GamePublicState, ModActionInput } from '@yilbasi/shared';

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

/**
 * Oyun içi moderatör akış ve süre kontrol çubuğu.
 */
export function ModStepBar({ game, isPaused, onModAction }: ModStepBarProps) {
  const step = describeStep(game);
  if (step.isFinished) return null;

  return (
    <div className="rounded-2xl border border-[#FFD166]/35 bg-[#1B1033]/95 p-3 shadow-lg shadow-[#9D4EDD]/10">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {step.isManual ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#06D6A0]/15 px-3 py-1.5 text-xs font-extrabold text-[#06D6A0]">
              <MessageCircle className="h-3.5 w-3.5" />
              Sohbet Modu: Geçmeniz bekleniyor
            </span>
          ) : (
            <span className="text-xs font-bold text-purple-200/80">Canlı Süre Kontrolü:</span>
          )}

          <button
            type="button"
            onClick={() => void onModAction({ kind: 'adjust-timer', deltaSec: 15 })}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-white hover:bg-white/15"
            title="Mevcut süreye +15 saniye ekle"
          >
            <Plus className="h-3.5 w-3.5 text-[#FFD166]" /> 15 sn
          </button>

          <button
            type="button"
            onClick={() => void onModAction({ kind: 'adjust-timer', deltaSec: 30 })}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-white hover:bg-white/15"
            title="Mevcut süreye +30 saniye ekle"
          >
            <Plus className="h-3.5 w-3.5 text-[#FFD166]" /> 30 sn
          </button>

          {step.canMakeManual && (
            <button
              type="button"
              onClick={() => void onModAction({ kind: 'adjust-timer', makeManual: true })}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#06D6A0]/35 bg-[#06D6A0]/10 px-2.5 text-xs font-bold text-[#06D6A0] hover:bg-[#06D6A0]/20"
              title="Sayacı durdurup moderatör geçişli sohbet moduna al"
            >
              <InfinityIcon className="h-3.5 w-3.5" /> Süresiz Yap
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onModAction({ kind: 'toggle-pause', paused: !isPaused })}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20"
          >
            {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            <span>{isPaused ? 'Devam' : 'Duraklat'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onModAction({ kind: 'next-step' })}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold text-white transition active:scale-95 ${
              step.isManual
                ? 'bg-gradient-to-r from-[#06D6A0] to-[#9D4EDD] shadow-lg shadow-[#06D6A0]/25'
                : 'bg-gradient-to-r from-[#FF2E93] to-[#9D4EDD] hover:brightness-110'
            }`}
          >
            <SkipForward className="h-4 w-4" />
            <span>{step.nextLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
