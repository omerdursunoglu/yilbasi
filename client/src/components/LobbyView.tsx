import { useState } from 'react';
import { Crown, SlidersHorizontal, Sparkles, Users, X } from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_IDS,
  type AllGameSettings,
  type GameId,
  type ModActionInput,
  type RoomPublicState,
} from '@yilbasi/shared';
import { GameSettingsPanel } from './GameSettingsPanel.js';

interface LobbyViewProps {
  roomState: RoomPublicState;
  onStartGame: (gameId: GameId) => Promise<unknown>;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

function formatSec(sec: number): string {
  return sec === 0 ? 'Mod Geçişli' : `${sec} sn`;
}

function summarizeGameSettings(gameId: GameId, all: AllGameSettings): string {
  switch (gameId) {
    case 'manifest-arena': {
      const s = all['manifest-arena'];
      return `${s.rounds} soru • Cevap: ${formatSec(s.questionDurationSec)} • Sohbet: ${formatSec(s.revealDurationSec)}`;
    }
    case 'who-manifested': {
      const s = all['who-manifested'];
      return `Yazma: ${formatSec(s.collectDurationSec)} • Tahmin: ${formatSec(s.guessDurationSec)} • Sohbet: ${formatSec(s.revealDurationSec)}`;
    }
    case 'common-mind': {
      const s = all['common-mind'];
      return `${s.rounds} tur • Cevap: ${formatSec(s.answeringDurationSec)} • İnceleme: ${formatSec(s.reviewDurationSec)}`;
    }
    case 'emoji-cipher': {
      const s = all['emoji-cipher'];
      return `${s.rounds} tur • Seçim: ${formatSec(s.pickEmojisDurationSec)} • Tahmin: ${formatSec(s.guessDurationSec)}`;
    }
    case 'who-among-us': {
      const s = all['who-among-us'];
      return `${s.rounds} soru • Oylama: ${formatSec(s.votingDurationSec)} • Sohbet: ${formatSec(s.revealDurationSec)}`;
    }
    case 'midnight-panic': {
      const s = all['midnight-panic'];
      return `${s.rounds} tur • İlk bomba: ${s.initialTurnSec} sn • Tur sonu: ${formatSec(s.roundOverDurationSec)}`;
    }
  }
}

export function LobbyView({ roomState, onStartGame, onModAction }: LobbyViewProps) {
  const isMod = Boolean(roomState.mod?.authenticated);
  const [editingGameId, setEditingGameId] = useState<GameId | null>(null);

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

      {/* Moderatör Seçili Oyun Ayarları */}
      {isMod && editingGameId && (
        <div className="space-y-2 rounded-3xl border border-[#FFD166]/40 bg-[#140A26] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFD166]">
              Oyun Ayarları Düzenleniyor
            </span>
            <button
              type="button"
              onClick={() => setEditingGameId(null)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 px-2.5 text-xs font-bold text-purple-200 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" /> Kapat
            </button>
          </div>
          <GameSettingsPanel
            gameId={editingGameId}
            allSettings={roomState.gameSettings}
            onModAction={onModAction}
          />
        </div>
      )}

      {/* 6 Yılbaşı Oyun Kartı */}
      <div className="grid gap-3 sm:grid-cols-2">
        {GAME_IDS.map((gid) => {
          const g = GAME_CATALOG[gid];
          const isEditing = editingGameId === gid;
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
                <p className="mt-2 rounded-xl border border-white/10 bg-[#110824] px-2.5 py-1.5 text-[11px] font-semibold text-purple-200/80">
                  {summarizeGameSettings(gid, roomState.gameSettings)}
                </p>
              </div>

              {isMod && (
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void onStartGame(gid)}
                    className="min-h-[44px] flex-1 rounded-xl bg-white/10 px-3 text-xs font-extrabold text-white transition hover:bg-[#FF2E93]"
                  >
                    Bu Oyunu Başlat
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingGameId(isEditing ? null : gid)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                      isEditing
                        ? 'border-[#FFD166] bg-[#FFD166]/20 text-[#FFD166]'
                        : 'border-white/15 bg-white/5 text-purple-100 hover:border-white/30'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Ayarlar</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
