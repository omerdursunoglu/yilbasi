import { useEffect, useRef } from 'react';
import { Bomb, Gift, PiggyBank, ShieldCheck } from 'lucide-react';
import {
  CURSED_GIFTS_REACTION_EMOJIS,
  type ActionAck,
  type CursedGiftsPublicState,
  type GameActionInput,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: CursedGiftsPublicState;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function CursedGiftsView({
  state,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const isRoundOver = state.phase === 'round-over' || state.phase === 'finished';
  const lastStepRef = useRef<number>(-1);
  const lastRoundRef = useRef<string>('');

  useEffect(() => {
    if (lastRoundRef.current !== state.roundId) {
      lastRoundRef.current = state.roundId;
      lastStepRef.current = state.stepNumber;
      return;
    }
    if (state.lastOpenedBox && state.stepNumber !== lastStepRef.current) {
      lastStepRef.current = state.stepNumber;
      if (state.lastOpenedBox.reward.kind === 'bomb') {
        soundEngine.playWrong();
      } else {
        soundEngine.playChime();
      }
    }
  }, [state.roundId, state.stepNumber, state.lastOpenedBox]);

  useEffect(() => {
    if (isRoundOver && state.lastOpenedBox?.reward.kind === 'bomb') {
      soundEngine.playWrong();
    }
  }, [isRoundOver, state.lastOpenedBox]);

  const openedMap = new Map(state.openedBoxes.map((b) => [b.boxIndex, b.reward]));
  const revealedMap = state.revealedAllBoxes
    ? new Map(state.revealedAllBoxes.map((b) => [b.boxIndex, b]))
    : null;

  const canReact =
    !isAfk &&
    (state.myStatus === 'cashed-out' ||
      state.myStatus === 'eliminated' ||
      state.phase === 'round-over');

  return (
    <div className="stage-surface relative space-y-5 overflow-hidden rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-extrabold text-[#B45309] dark:bg-[#3B2609] dark:text-[#FCD34D]">
          <Gift className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Lanetli Hediye Kutuları</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-scoreboard rounded-full bg-[#EFF7C9] px-3 py-1 text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]">
            Kasa: +{state.pot}
          </span>
          <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-extrabold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
            {state.roundNumber} / {state.totalRounds}
          </span>
        </div>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      {/* Uçuşan tepki emojileri */}
      {state.reactions.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-[#FDF2F7]/80 px-3 py-2 dark:bg-[#2B1422]/80">
          {state.reactions.slice(-8).map((r) => (
            <span
              key={r.id}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#240B18] shadow-sm dark:bg-[#200E19] dark:text-[#FCEEF5]"
            >
              <span>{r.emoji}</span>
              <span className="max-w-[70px] truncate text-[11px] text-[#7D4B65] dark:text-[#B488A0]">
                {r.nickname}
              </span>
            </span>
          ))}
        </div>
      )}

      {/* 12 Hediye Kutusu Izgarası */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {Array.from({ length: 12 }, (_, idx) => {
          const opened = openedMap.get(idx);
          const revealed = revealedMap?.get(idx);
          const reward = opened ?? revealed?.reward;
          const isBomb = reward?.kind === 'bomb';
          const isDimmed = Boolean(revealed && !revealed.wasOpened);

          return (
            <div
              key={idx}
              className={`flex min-h-[76px] flex-col items-center justify-center rounded-2xl p-2 text-center transition-all ${
                !reward
                  ? 'border-2 border-dashed border-[#C91868]/25 bg-[#FDF2F7] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422]'
                  : isBomb
                    ? 'bg-[#C81E3D] text-white shadow-sm'
                    : 'bg-[#EFF7C9] text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]'
              } ${isDimmed ? 'opacity-65' : ''}`}
            >
              {!reward ? (
                <>
                  <Gift className="h-6 w-6 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
                  <span className="font-scoreboard mt-1 text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                    #{idx + 1}
                  </span>
                </>
              ) : isBomb ? (
                <>
                  <Bomb className="h-6 w-6" aria-hidden="true" />
                  <span className="mt-1 text-[11px] font-extrabold leading-tight">
                    2026 Laneti
                  </span>
                </>
              ) : (
                <>
                  <span className="font-scoreboard text-lg font-black">{reward.label}</span>
                  <span className="text-[10px] font-bold opacity-80">
                    {isDimmed ? 'Açılmadı' : 'Açıldı'}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Karar Penceresi */}
      {state.phase === 'choosing' && state.myStatus === 'active' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={state.myDecision !== null || isAfk || isPaused}
              onClick={() => {
                soundEngine.playPop(2);
                void onAction({
                  kind: 'cursed-gifts:decide',
                  roundId: state.roundId,
                  stepNumber: state.stepNumber,
                  decision: 'continue',
                });
              }}
              className={`flex min-h-[64px] items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold transition active:scale-[0.98] ${
                state.myDecision === 'continue'
                  ? 'bg-[#C91868] text-white ring-4 ring-[#C91868]/30'
                  : 'bg-[#FCE2EE] text-[#C91868] hover:bg-[#FAD1E4] dark:bg-[#471F36] dark:text-[#FF8CC2]'
              } disabled:cursor-default`}
            >
              <Gift className="h-5 w-5" aria-hidden="true" />
              <span>DEVAM ET (Risk Al)</span>
            </button>

            <button
              type="button"
              disabled={state.myDecision !== null || isAfk || isPaused}
              onClick={() => {
                soundEngine.playSuccess();
                void onAction({
                  kind: 'cursed-gifts:decide',
                  roundId: state.roundId,
                  stepNumber: state.stepNumber,
                  decision: 'cash-out',
                });
              }}
              className={`flex min-h-[64px] items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold transition active:scale-[0.98] ${
                state.myDecision === 'cash-out'
                  ? 'bg-[#0C7A4D] text-white ring-4 ring-[#0C7A4D]/30'
                  : 'bg-[#E2F7EE] text-[#06472C] hover:bg-[#CCF0E0] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
              } disabled:cursor-default`}
            >
              <PiggyBank className="h-5 w-5" aria-hidden="true" />
              <span>KASAYA AL &amp; ÇEKİL (+{state.pot})</span>
            </button>
          </div>
          <p className="text-center text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
            {state.myDecision
              ? 'Kararın kaydedildi, kutu açılıyor...'
              : `${state.inRoundPlayerIds.length} oyuncu riskte • ${state.decidedPlayerIds.length} kişi karar verdi`}
          </p>
        </div>
      )}

      {state.myStatus === 'cashed-out' && (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-[#E2F7EE] px-4 py-3 text-sm font-extrabold text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Puanını kasaya kilitledin! Diğerlerini izleyip tepki atabilirsin.</span>
        </div>
      )}

      {state.myStatus === 'eliminated' && (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-[#FCE6EA] px-4 py-3 text-sm font-extrabold text-[#8E122B] dark:bg-[#43121E] dark:text-[#FDA4AF]">
          <Bomb className="h-4 w-4" aria-hidden="true" />
          <span>2026 Lanetine yakalandın! Bu tur 0 puan aldın.</span>
        </div>
      )}

      {/* Tepki Emoji Çubuğu (Çekilen veya Elenenler için) */}
      {canReact && state.phase !== 'finished' && (
        <div className="flex items-center justify-center gap-2">
          {CURSED_GIFTS_REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                soundEngine.playPop();
                void onAction({
                  kind: 'cursed-gifts:react',
                  roundId: state.roundId,
                  emoji,
                });
              }}
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF2F7] text-2xl transition hover:scale-110 active:scale-95 dark:bg-[#2B1422]"
              aria-label={`Tepki gönder: ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Kasaya Çekilenler Özeti */}
      {state.cashedOutPlayers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[#C91868]/10 pt-3 dark:border-[#FF6BB0]/15">
          <span className="text-xs font-extrabold text-[#7D4B65] dark:text-[#B488A0]">
            Kasaya Alanlar:
          </span>
          {state.cashedOutPlayers.map((c) => (
            <span
              key={c.playerId}
              className="font-scoreboard rounded-full bg-[#EFF7C9] px-2.5 py-0.5 text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]"
            >
              {c.nickname} +{c.points}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
