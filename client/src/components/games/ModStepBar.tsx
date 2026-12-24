import { useEffect, useState } from 'react';
import {
  Flag,
  Infinity as InfinityIcon,
  MessageCircle,
  Pause,
  Play,
  Plus,
  SkipForward,
} from 'lucide-react';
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
  const isLast = game.roundNumber >= game.totalRounds;
  return {
    nextLabel:
      game.phase === 'preview'
        ? 'Deseni gizle'
        : game.phase === 'question'
          ? 'Cevabı Aç'
          : isLast
            ? 'Oyunu Bitir'
            : 'Sonraki Tur',
    isManual: game.endsAt == null,
    canMakeManual: game.phase !== 'preview' && game.endsAt != null,
    isFinished: game.phase === 'finished',
  };
}

export function ModStepBar({ game, isPaused, onModAction }: ModStepBarProps) {
  const step = describeStep(game);
  const [confirmEndGame, setConfirmEndGame] = useState(false);

  useEffect(() => {
    setConfirmEndGame(false);
  }, [game.gameId, step.isFinished]);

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
    <div className="stage-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            void onModAction({ kind: 'toggle-pause', paused: !isPaused });
          }}
          title="Kısayol: Boşluk (Space)"
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition active:scale-95 ${
            isPaused
              ? 'bg-[#C5DF3A] text-[#1A2603]'
              : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
          }`}
        >
          {isPaused ? (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isPaused ? 'Devam' : 'Duraklat'}</span>
        </button>

        <button
          type="button"
          disabled={game.phase === 'preview'}
          onClick={() => {
            soundEngine.playPop();
            void onModAction({ kind: 'adjust-timer', deltaSec: 15 });
          }}
          className="font-scoreboard inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#FDF2F7] px-3 text-xs font-extrabold text-[#240B18] transition hover:bg-[#FCE2EE] active:scale-95 dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
          title="Mevcut süreye +15 saniye ekle"
        >
          <Plus className="h-3.5 w-3.5 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" /> 15s
        </button>

        {step.canMakeManual && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({ kind: 'adjust-timer', makeManual: true });
            }}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#DDF6EB] px-3 text-xs font-extrabold text-[#06472C] transition hover:brightness-95 active:scale-95 dark:bg-[#0D3826] dark:text-[#6EE7B7]"
            title="Sayacı durdurup moderatör geçişli sohbet moduna al"
          >
            <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" /> Süresiz
          </button>
        )}

        {step.isManual && (
          <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#DDF6EB] px-3 text-xs font-extrabold text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Sohbet Modu
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {confirmEndGame ? (
          <div className="flex items-center gap-1.5 rounded-xl bg-[#FFF0F3] px-2.5 py-1 dark:bg-[#3B121E]">
            <span className="text-[11px] font-extrabold text-[#9F1239] dark:text-[#FDA4AF]">
              Bitirilsin mi?
            </span>
            <button
              type="button"
              onClick={() => {
                setConfirmEndGame(false);
                soundEngine.playPop();
                void onModAction({ kind: 'end-game' });
              }}
              className="min-h-[32px] rounded-lg bg-[#C81E3D] px-2.5 text-xs font-extrabold text-white transition hover:bg-[#A81631] active:scale-95"
            >
              Evet, Bitir
            </button>
            <button
              type="button"
              onClick={() => setConfirmEndGame(false)}
              className="min-h-[32px] rounded-lg bg-white/80 px-2.5 text-xs font-bold text-[#5F2F48] transition hover:bg-white dark:bg-[#200E19] dark:text-[#DAB5C9]"
            >
              İptal
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setConfirmEndGame(true);
            }}
            title="Mevcut oyunu bitirip sonuç ekranına geç"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FFF0F3] px-3 text-xs font-extrabold text-[#C81E3D] transition hover:bg-[#FFE0E6] active:scale-95 dark:bg-[#3B121E] dark:text-[#FDA4AF] dark:hover:bg-[#4F1828]"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Oyunu Bitir</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playChime();
            void onModAction({ kind: 'next-step' });
          }}
          title="Kısayol: N"
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition active:scale-95 ${
            step.isManual ? 'bg-[#C5DF3A] text-[#1A2603]' : 'bg-[#C91868] text-white hover:bg-[#B0145A]'
          }`}
        >
          <span>{step.nextLabel}</span>
          <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
