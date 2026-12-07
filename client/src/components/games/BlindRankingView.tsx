import { useEffect, useRef } from 'react';
import { Award, ListOrdered, Sparkles } from 'lucide-react';
import type { ActionAck, BlindRankingPublicState, GameActionInput } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: BlindRankingPublicState;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

export function BlindRankingView({
  state,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const isReveal = state.phase === 'reveal' || state.phase === 'finished';
  const revealedRoundRef = useRef<string | null>(null);

  useEffect(() => {
    if (isReveal && state.reveal && revealedRoundRef.current !== state.roundId) {
      revealedRoundRef.current = state.roundId;
      if (state.reveal.myScore >= 120) soundEngine.playSuccess();
      else soundEngine.playChime();
    }
  }, [isReveal, state.reveal, state.roundId]);

  const placedCurrentAlready = Boolean(
    state.currentItem && Object.values(state.mySlots).includes(state.currentItem)
  );

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-extrabold text-[#6D28D9] dark:bg-[#2E1065] dark:text-[#DDD6FE]">
          <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kör Sıralama</span>
        </div>
        <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-extrabold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          Tur {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      <div>
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
          Tema
        </p>
        <h2 className="font-display mt-0.5 text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl">
          {state.theme}
        </h2>
      </div>

      {state.phase === 'placing' && state.currentItem && (
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-[#C91868]/25 bg-[#FCE2EE] p-4 text-center dark:border-[#FF6BB0]/30 dark:bg-[#471F36]">
            <span className="font-scoreboard text-[11px] font-extrabold uppercase tracking-wider text-[#C91868] dark:text-[#FF8CC2]">
              Öğe {state.itemIndex + 1} / {state.totalItems}
            </span>
            <p className="font-display mt-1 text-2xl font-black text-[#240B18] dark:text-[#FCEEF5]">
              {state.currentItem}
            </p>
            <p className="mt-1 text-xs font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
              {placedCurrentAlready
                ? 'Yerleştirildi! Diğer oyuncular bekleniyor...'
                : 'Boş bir sıraya (1 = En İyi) dokunarak yerleştir!'}
            </p>
          </div>

          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((slot) => {
              const occupiedItem = state.mySlots[slot];
              const isDisabled = Boolean(occupiedItem) || placedCurrentAlready || isAfk || isPaused;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    soundEngine.playPop(5 - slot);
                    void onAction({
                      kind: 'blind-ranking:place',
                      roundId: state.roundId,
                      itemIndex: state.itemIndex,
                      slot,
                    });
                  }}
                  className={`flex min-h-[54px] w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition active:scale-[0.99] ${
                    occupiedItem
                      ? 'bg-[#EFF7C9] text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]'
                      : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
                  } disabled:cursor-default`}
                >
                  <span className="font-scoreboard flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-base font-black text-[#C91868] dark:bg-[#200E19] dark:text-[#FF6BB0]">
                    {slot}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-extrabold sm:text-base">
                    {occupiedItem ?? 'Boş Yuva — Buraya Yerleştir'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isReveal && state.reveal && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EFF7C9] px-4 py-3 dark:bg-[#2B3709]">
            <span className="text-sm font-extrabold text-[#1A2603] dark:text-[#DDF46E]">
              Ortak Grup Sıralaması Açıldı!
            </span>
            <span className="font-scoreboard rounded-full bg-white px-3 py-1 text-xs font-black text-[#0C7A4D] dark:bg-[#200E19] dark:text-[#34D399]">
              Bu Tur Puanın: +{state.reveal.myScore}
            </span>
          </div>

          <div className="space-y-2">
            {state.reveal.consensus.map((c) => {
              const myPlace = state.reveal!.myPlacements.find((p) => p.item === c.item);
              return (
                <div
                  key={c.item}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#FDF2F7] px-4 py-3 dark:bg-[#2B1422]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="font-scoreboard flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C91868] text-sm font-black text-white">
                      {c.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                        {c.item}
                      </p>
                      <p className="font-scoreboard text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                        Ort. sıra: {c.avgSlot}
                        {myPlace ? ` • Senin sıran: #${myPlace.mySlot}` : ''}
                      </p>
                    </div>
                  </div>
                  {myPlace && (
                    <span
                      className={`font-scoreboard shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        myPlace.points >= 40
                          ? 'bg-[#E2F7EE] text-[#0C7A4D] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                          : myPlace.points > 0
                            ? 'bg-[#FFF3D4] text-[#9A4D00] dark:bg-[#3B2609] dark:text-[#FCD34D]'
                            : 'bg-white text-[#7D4B65] dark:bg-[#200E19] dark:text-[#B488A0]'
                      }`}
                    >
                      +{myPlace.points}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {state.reveal.marginalPlayer && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#FFF8DB] px-4 py-3 text-sm font-extrabold text-[#9A4D00] dark:bg-[#3B2E09] dark:text-[#FCD34D]">
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Marjinal Zevk Rozeti: {state.reveal.marginalPlayer.nickname}
              </span>
              <span className="font-scoreboard inline-flex items-center gap-1 text-xs">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                Sapma {state.reveal.marginalPlayer.distance}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
