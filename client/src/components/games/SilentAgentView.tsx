import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, EyeOff, ShieldAlert, UserCheck, Vote } from 'lucide-react';
import type {
  ActionAck,
  GameActionInput,
  SilentAgentPublicState,
  SilentAgentTag,
} from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface Props {
  state: SilentAgentPublicState;
  myPlayerId?: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

const TAG_META: Array<{ id: SilentAgentTag; label: string }> = [
  { id: 'too-general', label: 'Çok genel 🤔' },
  { id: 'super-suspicious', label: 'Aşırı şüpheli 👀' },
  { id: 'definitely-innocent', label: 'Kesin masum ✅' },
];

export function SilentAgentView({
  state,
  myPlayerId = null,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: Props) {
  const [clue, setClue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const revealedRoundRef = useRef<string | null>(null);

  useEffect(() => {
    setClue('');
    setError(null);
  }, [state.roundId, state.phase]);

  useEffect(() => {
    if (state.phase === 'reveal' && state.reveal && revealedRoundRef.current !== state.roundId) {
      revealedRoundRef.current = state.roundId;
      const won =
        myPlayerId !== null && state.reveal.winners.some((w) => w.playerId === myPlayerId);
      if (won) {
        soundEngine.playSuccess();
      } else {
        soundEngine.playChime();
      }
    }
  }, [state.phase, state.reveal, state.roundId, myPlayerId]);

  const handleClueSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = clue.trim();
    if (!trimmed) {
      soundEngine.playWrong();
      setError('Tek kelimelik bir ipucu yaz.');
      return;
    }
    if (/\s/.test(trimmed)) {
      soundEngine.playWrong();
      setError('İpucu tek kelime olmalı (boşluk içeremez).');
      return;
    }
    soundEngine.playPop();
    setSubmitting(true);
    const res = await onAction({
      kind: 'silent-agent:clue',
      roundId: state.roundId,
      text: trimmed,
    });
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playChime();
      setClue('');
    } else if (res.message) {
      soundEngine.playWrong();
      setError(res.message);
    }
  };

  return (
    <div className="stage-surface space-y-6 rounded-[28px] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE6F0] px-3 py-1 text-xs font-extrabold text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sessiz Ajan</span>
        </div>
        <span className="font-scoreboard rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
          Tur {state.roundNumber} / {state.totalRounds}
        </span>
      </div>

      {state.phase !== 'finished' && (
        <RoundTimerBar
          startedAt={state.startedAt}
          endsAt={state.endsAt}
          serverNow={serverNow}
          isPaused={isPaused}
          manualLabel={
            state.phase === 'clue'
              ? 'Tek kelimelik ipucu yazma süresi'
              : state.phase === 'voting'
                ? 'Kartları etiketle ve ajana oy ver'
                : 'Tur sonucu — Sohbet zamanı'
          }
        />
      )}

      {/* Gizli Kelime Kartı */}
      {state.myWord && state.phase !== 'reveal' && state.phase !== 'finished' && (
        <div className="rounded-[22px] bg-[#FDF2F7] p-4 text-center dark:bg-[#2B1422]">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
            Senin Gizli Kelimen
          </p>
          <p className="font-display mt-1 text-2xl font-extrabold text-[#C91868] dark:text-[#FF6BB0] sm:text-3xl">
            {state.myWord}
          </p>
          {state.myIsAgent === true && (
            <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#FCE6EA] px-3 py-0.5 text-xs font-extrabold text-[#C81E3D]">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Gizli Mod: Sen AJANSIN! Fark ettirme.
            </p>
          )}
        </div>
      )}

      {state.phase === 'clue' && (
        <div className="space-y-4">
          <div className="text-center">
            <h2 className="font-display text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl">
              Kelimeni açık etmeden tek kelimelik ipucu yaz!
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              Maksimum 20 karakter • Ana kelimeyi yazamazsın •{' '}
              <span className="font-scoreboard font-bold">{state.submittedPlayerIds.length}</span>{' '}
              kişi yazdı
            </p>
          </div>

          {state.myClueStatus === 'none' ? (
            <form onSubmit={handleClueSubmit} className="mx-auto max-w-md space-y-3">
              <input
                type="text"
                value={clue}
                maxLength={20}
                disabled={isAfk || submitting}
                onChange={(e) => setClue(e.target.value)}
                placeholder="Örn: Kış, Sahne, Tatlı..."
                className="candy-input min-h-[52px] w-full rounded-2xl px-4 text-center text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
              />
              {error && (
                <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FCE6EA] px-3 py-2 text-xs font-bold text-[#C81E3D]">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={isAfk || submitting}
                className="min-h-[48px] w-full rounded-2xl bg-[#C91868] px-6 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? 'Gönderiliyor...' : 'İpucunu Gönder'}
              </button>
            </form>
          ) : (
            <div className="mx-auto max-w-md rounded-2xl bg-[#EAF4B6] p-4 text-center dark:bg-[#2B3709]">
              <p className="text-xs font-extrabold text-[#1A2603] dark:text-[#DDF46E]">
                {state.myClueStatus === 'pending-mod'
                  ? 'İpucun Ece’nin ön-onay kuyruğuna gönderildi ⏳'
                  : state.myClueStatus === 'rejected'
                    ? 'İpucun moderatör tarafından reddedildi.'
                    : `İpucun kaydedildi: "${state.myClueText}" ✅`}
              </p>
            </div>
          )}
        </div>
      )}

      {state.phase === 'voting' && (
        <div className="space-y-4">
          <div className="text-center">
            <h2 className="font-display text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
              İpuçlarını İncele & Ajanı Bul!
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              Kartlara tek dokunuşla şüphe etiketi yapıştır ve ajan olduğunu düşündüğün kişiye oy ver.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {state.cards.map((card) => {
              const isMe = card.playerId === myPlayerId;
              const isVoted = state.myVoteTargetId === card.playerId;
              return (
                <div
                  key={card.playerId}
                  className={`rounded-2xl p-4 transition ${
                    isVoted
                      ? 'bg-[#FCE6F0] ring-2 ring-[#C91868] dark:bg-[#3B1A2D] dark:ring-[#FF6BB0]'
                      : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#7D4B65] dark:text-[#B488A0]">
                        {card.nickname} {isMe ? '(Sen)' : ''}
                      </p>
                      <p className="font-display mt-0.5 text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                        “{card.clue}”
                      </p>
                    </div>
                    {!isMe && (
                      <button
                        type="button"
                        disabled={isAfk || state.myVoteTargetId !== null}
                        onClick={() => {
                          soundEngine.playPop();
                          void onAction({
                            kind: 'silent-agent:vote',
                            roundId: state.roundId,
                            targetId: card.playerId,
                          });
                        }}
                        className={`inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-extrabold transition active:scale-95 ${
                          isVoted
                            ? 'bg-[#C91868] text-white'
                            : 'bg-white text-[#240B18] hover:bg-[#FCE2EE] disabled:opacity-50 dark:bg-[#200E19] dark:text-[#FCEEF5]'
                        }`}
                      >
                        <Vote className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isVoted ? 'Oylandı' : 'Ajan Bu!'}</span>
                      </button>
                    )}
                  </div>

                  {/* Kart Etiketleri */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {TAG_META.map((t) => {
                      const count = card.tagCounts[t.id] ?? 0;
                      const active = card.myTag === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={isAfk}
                          onClick={() => {
                            soundEngine.playTap();
                            void onAction({
                              kind: 'silent-agent:tag',
                              roundId: state.roundId,
                              targetPlayerId: card.playerId,
                              tag: t.id,
                            });
                          }}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                              ? 'bg-[#C91868] text-white'
                              : 'bg-white/90 text-[#5F2F48] hover:bg-white dark:bg-[#200E19] dark:text-[#DAB5C9]'
                          }`}
                        >
                          {t.label} {count > 0 ? `(${count})` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {state.phase === 'reveal' && state.reveal && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#E2F7EE] p-4 text-center dark:bg-[#103527]">
              <p className="text-[11px] font-extrabold uppercase text-[#0C7A4D] dark:text-[#5EEAD4]">
                Ana Kelime
              </p>
              <p className="font-display mt-1 text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                {state.reveal.mainWord}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FCE6EA] p-4 text-center dark:bg-[#3A121D]">
              <p className="text-[11px] font-extrabold uppercase text-[#C81E3D] dark:text-[#FF8FA3]">
                Ajan Kelimesi
              </p>
              <p className="font-display mt-1 text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                {state.reveal.agentWord}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FDF2F7] p-4 text-center dark:bg-[#2B1422]">
            <p className="text-xs font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
              Ajan{state.reveal.agentNicknames.length > 1 ? 'lar' : ''}:{' '}
              <strong className="text-[#C91868] dark:text-[#FF6BB0]">
                {state.reveal.agentNicknames.join(', ')}
              </strong>{' '}
              {state.reveal.caughtAgentIds.length > 0 ? 'yakalandı! 🎯' : 'gizlenmeyi başardı! 🕶️'}
            </p>
          </div>

          {state.reveal.winners.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold uppercase text-[#7D4B65] dark:text-[#B488A0]">
                Puan Kazananlar
              </p>
              <div className="flex flex-wrap gap-2">
                {state.reveal.winners.map((w) => (
                  <span
                    key={w.playerId}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EAF4B6] px-3 py-1 text-xs font-extrabold text-[#1A2603]"
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {w.nickname} +{w.points}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
