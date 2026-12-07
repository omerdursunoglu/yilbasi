import { Crown, Sparkles, Users } from 'lucide-react';
import { GAME_CATALOG, GAME_IDS, type GameId, type RoomPublicState } from '@yilbasi/shared';

interface LobbyViewProps {
  roomState: RoomPublicState;
  onStartGame: (gameId: GameId) => Promise<unknown>;
}

export function LobbyView({ roomState, onStartGame }: LobbyViewProps) {
  const isMod = Boolean(roomState.mod?.authenticated);

  return (
    <div className="space-y-5">
      <div className="manifest-card-glow rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2E93]/20 px-3 py-1 text-xs font-bold text-[#FF70A6]">
              <Sparkles className="h-3.5 w-3.5" /> Lobi Hazır
            </span>
            <h2 className="font-display mt-2 text-2xl font-extrabold text-white sm:text-3xl">
              Hoş Geldin, {roomState.me?.nickname}! 🥂
            </h2>
            <p className="mt-1 text-sm text-purple-200/80">
              {isMod
                ? 'Aşağıdan bir oyun seçip hemen başlatabilirsin veya üstteki Ece Panelini açabilirsin.'
                : 'Ece birazdan ilk oyunu başlatacak. Hazırda bekle!'}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#120926] px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-purple-200/75">
              <Users className="h-4 w-4 text-[#06D6A0]" /> Hazır Oyuncu
            </div>
            <div className="font-display mt-0.5 text-2xl font-extrabold text-[#FFD166]">
              {roomState.players.length}
            </div>
          </div>
        </div>

        {/* Oyuncu rozetleri */}
        <div className="mt-4 flex flex-wrap gap-2">
          {roomState.players.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#110824] px-3 py-1.5 text-xs font-bold text-white"
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.avatarColor }} />
              {p.nickname}
              {p.isModeratorPlayer && <Crown className="h-3.5 w-3.5 text-[#FFD166]" />}
            </span>
          ))}
        </div>
      </div>

      {/* 6 Yılbaşı Oyun Kartı */}
      <div className="grid gap-3 sm:grid-cols-2">
        {GAME_IDS.map((gid) => {
          const g = GAME_CATALOG[gid];
          return (
            <div
              key={gid}
              className="manifest-card flex flex-col justify-between rounded-2xl p-4 transition hover:border-white/25"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#120A24]"
                    style={{ backgroundColor: g.accentHex }}
                  >
                    {g.badge}
                  </span>
                  <span className="text-[11px] font-semibold text-purple-200/60">
                    Min. {g.minPlayers} kişi
                  </span>
                </div>
                <h3 className="font-display mt-2.5 text-lg font-extrabold text-white">{g.title}</h3>
                <p className="text-xs font-semibold text-[#FFD166]">{g.subtitle}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-purple-200/75">{g.description}</p>
              </div>

              {isMod && (
                <button
                  type="button"
                  onClick={() => void onStartGame(gid)}
                  className="mt-4 min-h-[44px] w-full rounded-xl bg-white/10 px-3 text-xs font-extrabold text-white transition hover:bg-[#FF2E93]"
                >
                  Bu Oyunu Başlat
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
