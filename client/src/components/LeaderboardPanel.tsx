import { useState } from 'react';
import { Award, Crown, Medal, Trophy } from 'lucide-react';
import type { RoomPublicState } from '@yilbasi/shared';

interface LeaderboardPanelProps {
  roomState: RoomPublicState;
}

export function LeaderboardPanel({ roomState }: LeaderboardPanelProps) {
  const [tab, setTab] = useState<'current' | 'overall'>(
    roomState.roomPhase === 'in-game' ? 'current' : 'overall'
  );

  const entries =
    tab === 'current' ? roomState.currentGameLeaderboard : roomState.overallLeaderboard;

  const myId = roomState.me?.playerId;

  return (
    <aside className="manifest-card flex flex-col rounded-3xl p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[#FFD166]" />
          <h3 className="font-display text-base font-bold text-white">Sıralama</h3>
        </div>
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-purple-200">
          {roomState.bestN === 'all' ? 'Tüm Oyunlar' : `En İyi ${roomState.bestN}`}
        </span>
      </div>

      {/* Sekmeler */}
      <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#0D071A] p-1">
        <button
          type="button"
          onClick={() => setTab('current')}
          className={`min-h-[44px] rounded-xl text-xs font-bold transition ${
            tab === 'current'
              ? 'bg-[#FF2E93] text-white shadow'
              : 'text-purple-200/70 hover:text-white'
          }`}
        >
          Aktif Oyun
        </button>
        <button
          type="button"
          onClick={() => setTab('overall')}
          className={`min-h-[44px] rounded-xl text-xs font-bold transition ${
            tab === 'overall'
              ? 'bg-[#FFD166] text-[#120A24] shadow'
              : 'text-purple-200/70 hover:text-white'
          }`}
        >
          Genel (F1)
        </button>
      </div>

      {tab === 'overall' && (
        <p className="mb-3 text-[11px] leading-snug text-purple-200/65">
          F1 Puanı (25-18-15...) •{' '}
          {roomState.bestN === 'all'
            ? 'Tüm oyunlar dahil.'
            : `En yüksek ${roomState.bestN} oyun puanı toplanır — geç katılanlar da yetişebilir!`}
        </p>
      )}

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#100822] p-5 text-center text-xs text-purple-200/60">
          Henüz sıralama oluşmadı.
        </div>
      ) : (
        <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
          {entries.map((entry) => {
            const isMe = entry.playerId === myId;
            return (
              <div
                key={entry.playerId}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 ${
                  isMe
                    ? 'border-[#FF2E93]/60 bg-[#FF2E93]/15'
                    : 'border-white/10 bg-[#120926]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 font-display text-xs font-extrabold text-white">
                    {entry.rank === 1 ? (
                      <Medal className="h-4 w-4 text-[#FFD166]" />
                    ) : entry.rank === 2 ? (
                      <Award className="h-4 w-4 text-slate-300" />
                    ) : entry.rank === 3 ? (
                      <Award className="h-4 w-4 text-amber-500" />
                    ) : (
                      entry.rank
                    )}
                  </span>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.avatarColor }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-sm font-bold text-white">
                        {entry.nickname}
                      </span>
                      {entry.isModeratorPlayer && <Crown className="h-3.5 w-3.5 shrink-0 text-[#FFD166]" />}
                    </div>
                    {tab === 'overall' && entry.bestGamePoints && entry.bestGamePoints.length > 0 && (
                      <div className="text-[10px] text-purple-200/60">
                        En iyi: {entry.bestGamePoints.join(' + ')}
                      </div>
                    )}
                  </div>
                </div>

                <span className="font-display shrink-0 text-sm font-extrabold tabular-nums text-[#FFD166]">
                  {entry.score}
                  <span className="ml-0.5 text-[10px] font-semibold text-purple-200/70">p</span>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
