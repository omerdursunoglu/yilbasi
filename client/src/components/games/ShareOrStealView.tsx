import { useEffect, useRef } from 'react';
import { Crown, Handshake, ShieldAlert, Sparkles } from 'lucide-react';
import {
  SHARE_OR_STEAL_BLUFF_CARDS,
  type ActionAck,
  type GameActionInput,
  type ShareOrStealPublicState,
  type ShareOrStealVipPrediction,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: ShareOrStealPublicState;
  myPlayerId: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

const VIP_PREDICTION_OPTIONS: Array<{
  id: ShareOrStealVipPrediction;
  label: string;
  desc: string;
}> = [
  { id: 'both-share', label: 'İkisi de Paylaşır 🤝', desc: '+100 / +100' },
  { id: 'one-steals', label: 'Biri Çalar 😈', desc: '+200 / 0' },
  { id: 'both-steal', label: 'İkisi de Çalar 🔥', desc: '0 / 0' },
];

export function ShareOrStealView({
  state,
  myPlayerId,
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
      soundEngine.playWhoosh();
      const myPair = state.reveal.pairs.find(
        (p) => p.playerAId === myPlayerId || p.playerBId === myPlayerId
      );
      const myPts = myPair
        ? myPair.playerAId === myPlayerId
          ? myPair.playerAPoints
          : myPair.playerBPoints
        : state.reveal.vipResult?.playerId === myPlayerId
          ? state.reveal.vipResult.points
          : 0;

      setTimeout(() => {
        if (myPts > 0) soundEngine.playSuccess();
        else soundEngine.playWrong();
      }, 220);
    }
  }, [isReveal, state.reveal, state.roundId, myPlayerId]);

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE4E6] px-3 py-1 text-xs font-extrabold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]">
          <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Paylaş ya da Çal</span>
        </div>
        <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-extrabold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      {/* FAZ 1: SESSİZ BLÖF */}
      {state.phase === 'bluff' && (
        <div className="space-y-4">
          {state.myPair ? (
            <>
              <div className="rounded-2xl bg-[#FDF2F7] p-4 dark:bg-[#2B1422]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
                  Bu Turdaki Eşin
                </p>
                <p className="font-display mt-1 text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                  {state.myPair.partnerNickname}
                </p>
                {state.myPair.partnerBluffIndex !== null ? (
                  <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#FCE2EE] px-3.5 py-2 text-sm font-extrabold text-[#C91868] dark:bg-[#471F36] dark:text-[#FF8CC2]">
                    <span>Eşinin Mesajı:</span>
                    <span>{SHARE_OR_STEAL_BLUFF_CARDS[state.myPair.partnerBluffIndex]}</span>
                  </div>
                ) : (
                  <p className="mt-2 text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
                    Eşin blöf kartını seçiyor...
                  </p>
                )}
              </div>

              <div>
                <p className="mb-2 text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                  Tek dokunuşla sessiz blöf kartı gönder:
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SHARE_OR_STEAL_BLUFF_CARDS.map((card, idx) => {
                    const selected = state.myPair?.myBluffIndex === idx;
                    return (
                      <button
                        key={card}
                        type="button"
                        disabled={state.myPair?.myBluffIndex !== null || isAfk || isPaused}
                        onClick={() => {
                          soundEngine.playPop(idx);
                          void onAction({
                            kind: 'share-or-steal:bluff',
                            roundId: state.roundId,
                            cardIndex: idx,
                          });
                        }}
                        className={`min-h-[54px] rounded-2xl px-4 py-3 text-left text-sm font-extrabold transition active:scale-[0.98] ${
                          selected
                            ? 'bg-[#C91868] text-white shadow-sm'
                            : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
                        } disabled:cursor-default`}
                      >
                        {card}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : state.isVipSpectator ? (
            <div className="rounded-2xl bg-[#FFF8DB] p-5 text-center dark:bg-[#3B2E09]">
              <Crown className="mx-auto h-7 w-7 text-[#B45309] dark:text-[#FCD34D]" aria-hidden="true" />
              <h3 className="font-display mt-2 text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                Bu Turun VIP Seyircisisin!
              </h3>
              <p className="mt-1 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                Eşleşen oyuncular blöf kartlarını gönderiyor. Birazdan karar fazında eşleşmenin sonucunu tahmin edip +100 puan kazanabilirsin!
              </p>
            </div>
          ) : (
            <p className="text-center text-sm font-bold text-[#7D4B65] dark:text-[#B488A0]">
              Eşleşmeler blöf yapıyor...
            </p>
          )}
        </div>
      )}

      {/* FAZ 2: GİZLİ KARAR */}
      {state.phase === 'decision' && (
        <div className="space-y-4">
          {state.myPair ? (
            <>
              <div className="rounded-2xl bg-[#FDF2F7] p-4 dark:bg-[#2B1422]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
                      Rakibin &amp; Ortağın
                    </p>
                    <p className="font-display text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {state.myPair.partnerNickname}
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#C91868] dark:bg-[#200E19] dark:text-[#FF6BB0]">
                    Ortada 200 Puan
                  </span>
                </div>
                {state.myPair.partnerBluffIndex !== null && (
                  <p className="mt-2 text-xs font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
                    Son mesajı: &ldquo;{SHARE_OR_STEAL_BLUFF_CARDS[state.myPair.partnerBluffIndex]}&rdquo;
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={state.myPair.myChoice !== null || isAfk || isPaused}
                  onClick={() => {
                    soundEngine.playChime();
                    void onAction({
                      kind: 'share-or-steal:decide',
                      roundId: state.roundId,
                      choice: 'share',
                    });
                  }}
                  className={`flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl p-4 transition active:scale-[0.97] ${
                    state.myPair.myChoice === 'share'
                      ? 'bg-[#0C7A4D] text-white ring-4 ring-[#0C7A4D]/30'
                      : 'bg-[#E2F7EE] text-[#06472C] hover:bg-[#CCF0E0] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                  } disabled:cursor-default`}
                >
                  <Handshake className="h-7 w-7" aria-hidden="true" />
                  <span className="font-display text-xl font-extrabold">PAYLAŞ</span>
                  <span className="text-xs font-bold opacity-85">İkiniz de paylaşırsanız +100</span>
                </button>

                <button
                  type="button"
                  disabled={state.myPair.myChoice !== null || isAfk || isPaused}
                  onClick={() => {
                    soundEngine.playPop(4);
                    void onAction({
                      kind: 'share-or-steal:decide',
                      roundId: state.roundId,
                      choice: 'steal',
                    });
                  }}
                  className={`flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl p-4 transition active:scale-[0.97] ${
                    state.myPair.myChoice === 'steal'
                      ? 'bg-[#C81E3D] text-white ring-4 ring-[#C81E3D]/30'
                      : 'bg-[#FCE6EA] text-[#8E122B] hover:bg-[#FAD2DA] dark:bg-[#43121E] dark:text-[#FDA4AF]'
                  } disabled:cursor-default`}
                >
                  <ShieldAlert className="h-7 w-7" aria-hidden="true" />
                  <span className="font-display text-xl font-extrabold">ÇAL</span>
                  <span className="text-xs font-bold opacity-85">Karşı paylaşırsa +200, ikiniz çalarsanız 0</span>
                </button>
              </div>

              <p className="text-center text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
                {state.myPair.myChoice
                  ? state.myPair.partnerDecided
                    ? 'İkiniz de kararınızı kilitlediniz!'
                    : 'Kararın gizlendi, eşinin kararı bekleniyor...'
                  : state.myPair.partnerDecided
                    ? 'Eşin kararını kilitledi! Sıra sende.'
                    : 'Gizli kararını seç.'}
              </p>
            </>
          ) : state.isVipSpectator && state.vipFeaturedPair ? (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#FFF8DB] p-4 dark:bg-[#3B2E09]">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#9A4D00] dark:text-[#FCD34D]">
                  VIP Seyirci Tahmini (+100 Puan)
                </p>
                <p className="font-display mt-1 text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                  {state.vipFeaturedPair.playerANickname} vs {state.vipFeaturedPair.playerBNickname}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                  Bu ikilinin kararı ne olacak?
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {VIP_PREDICTION_OPTIONS.map((opt) => {
                  const picked = state.myVipPrediction === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={state.myVipPrediction !== null || isAfk || isPaused}
                      onClick={() => {
                        soundEngine.playPop();
                        void onAction({
                          kind: 'share-or-steal:vip-predict',
                          roundId: state.roundId,
                          prediction: opt.id,
                        });
                      }}
                      className={`min-h-[60px] rounded-2xl p-3 text-left transition active:scale-[0.98] ${
                        picked
                          ? 'bg-[#C91868] text-white'
                          : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5]'
                      } disabled:cursor-default`}
                    >
                      <span className="block text-sm font-extrabold">{opt.label}</span>
                      <span className="block text-[11px] font-bold opacity-80">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-center text-sm font-bold text-[#7D4B65] dark:text-[#B488A0]">
              Oyuncular kararlarını veriyor ({state.decidedPlayerIds.length} kişi kilitledi)...
            </p>
          )}
        </div>
      )}

      {/* REVEAL: DRAMATİK KART AÇILIMI */}
      {isReveal && state.reveal && (
        <div className="space-y-3">
          <h3 className="font-display text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            Kartlar Açıldı!
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {state.reveal.pairs.map((p) => (
              <div
                key={p.pairId}
                className="rounded-2xl border border-[#C91868]/15 bg-[#FDF2F7] p-4 transition-all dark:border-[#FF6BB0]/20 dark:bg-[#2B1422]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {p.playerANickname}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                        p.playerAChoice === 'steal'
                          ? 'bg-[#FCE6EA] text-[#C81E3D] dark:bg-[#43121E] dark:text-[#FDA4AF]'
                          : 'bg-[#E2F7EE] text-[#0C7A4D] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                      }`}
                    >
                      {p.playerAChoice === 'steal'
                        ? 'ÇAL 😈'
                        : p.playerAChoice === 'share'
                          ? 'PAYLAŞ 🤝'
                          : 'Süre Doldu'}
                    </span>
                    <p className="font-scoreboard mt-1 text-xs font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                      +{p.playerAPoints}
                    </p>
                  </div>

                  <span className="text-xs font-black text-[#7D4B65] dark:text-[#B488A0]">VS</span>

                  <div className="min-w-0 flex-1 text-right">
                    <p className="truncate text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {p.playerBNickname}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                        p.playerBChoice === 'steal'
                          ? 'bg-[#FCE6EA] text-[#C81E3D] dark:bg-[#43121E] dark:text-[#FDA4AF]'
                          : 'bg-[#E2F7EE] text-[#0C7A4D] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                      }`}
                    >
                      {p.playerBChoice === 'steal'
                        ? 'ÇAL 😈'
                        : p.playerBChoice === 'share'
                          ? 'PAYLAŞ 🤝'
                          : 'Süre Doldu'}
                    </span>
                    <p className="font-scoreboard mt-1 text-xs font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                      +{p.playerBPoints}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {state.reveal.vipResult && (
            <div className="flex items-center justify-between rounded-2xl bg-[#FFF8DB] px-4 py-3 text-sm font-extrabold text-[#9A4D00] dark:bg-[#3B2E09] dark:text-[#FCD34D]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                VIP Seyirci: {state.reveal.vipResult.nickname}
              </span>
              <span className="font-scoreboard">
                {state.reveal.vipResult.won ? '+100 Puan Tuttu!' : '0 Puan'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
