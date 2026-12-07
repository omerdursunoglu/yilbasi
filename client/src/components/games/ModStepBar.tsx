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
  if (step.isFinished) return null;

  return (
    <div className="vip-surface rounded-2xl border-[#F4C95D]/30 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {step.isManual ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#22E58B]/35 bg-[#22E58B]/12 px-3 py-1.5 text-xs font-extrabold text-[#22E58B]">
              <MessageCircle className="h-3.5 w-3.5" />
              Sohbet Modu: Geçmeniz bekleniyor
            </span>
          ) : (
            <span className="text-xs font-bold text-[#B8B4AC]">Süre Kontrolü:</span>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({ kind: 'adjust-timer', deltaSec: 15 });
            }}
            className="font-scoreboard inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#F8F5EE]/12 bg-[#18181F] px-2.5 text-xs font-bold text-[#F8F5EE] transition hover:border-[#F4C95D]/50 active:scale-95"
            title="Mevcut süreye +15 saniye ekle"
          >
            <Plus className="h-3.5 w-3.5 text-[#F4C95D]" /> 15s
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({ kind: 'adjust-timer', deltaSec: 30 });
            }}
            className="font-scoreboard inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#F8F5EE]/12 bg-[#18181F] px-2.5 text-xs font-bold text-[#F8F5EE] transition hover:border-[#F4C95D]/50 active:scale-95"
            title="Mevcut süreye +30 saniye ekle"
          >
            <Plus className="h-3.5 w-3.5 text-[#F4C95D]" /> 30s
          </button>

          {step.canMakeManual && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                void onModAction({ kind: 'adjust-timer', makeManual: true });
              }}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#22E58B]/35 bg-[#22E58B]/10 px-2.5 text-xs font-bold text-[#22E58B] transition hover:bg-[#22E58B]/20 active:scale-95"
              title="Sayacı durdurup moderatör geçişli sohbet moduna al"
            >
              <InfinityIcon className="h-3.5 w-3.5" /> Süresiz Yap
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
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#F8F5EE]/15 bg-[#18181F] px-3 text-xs font-bold text-[#F8F5EE] transition hover:border-[#F4C95D]/50 active:scale-95"
          >
            {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            <span>{isPaused ? 'Devam' : 'Duraklat'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playChime();
              void onModAction({ kind: 'next-step' });
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold uppercase tracking-wider text-[#08080A] transition active:scale-95 ${
              step.isManual
                ? 'bg-[#C8FF00] shadow-[0_8px_20px_-8px_rgba(200,255,0,0.5)]'
                : 'bg-[#F4C95D] hover:brightness-105'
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
