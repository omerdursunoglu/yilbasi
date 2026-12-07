import { useState } from 'react';
import {
  Ban,
  Check,
  ChevronUp,
  Home,
  Lock,
  LogOut,
  PartyPopper,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BEST_N_VALUES,
  GAME_CATALOG,
  GAME_IDS,
  type BestNSetting,
  type GameId,
  type ManifestArenaCategory,
  type ModActionInput,
  type RoomPublicState,
} from '@yilbasi/shared';
import { GameSettingsPanel } from './GameSettingsPanel.js';
import { VipAvatarBadge } from './ui/VipAvatarBadge.js';
import { soundEngine } from '../lib/soundEngine.js';

interface ModeratorDrawerProps {
  open: boolean;
  roomState: RoomPublicState;
  onClose: () => void;
  onStartGame: (gameId: GameId, category?: ManifestArenaCategory) => Promise<unknown>;
  onModAction: (action: ModActionInput) => Promise<unknown>;
  onLogout: () => Promise<void>;
}

export function ModeratorDrawer({
  open,
  roomState,
  onClose,
  onStartGame,
  onModAction,
  onLogout,
}: ModeratorDrawerProps) {
  const [selectedGame, setSelectedGame] = useState<GameId>('manifest-arena');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmBanId, setConfirmBanId] = useState<string | null>(null);

  if (!roomState.mod?.authenticated || !open) return null;

  const arenaCategory = roomState.gameSettings['manifest-arena'].category;

  return (
    <div className="relative z-30 border-b border-[#F4C95D]/25 bg-[#111115]/96 px-3 py-4 shadow-2xl backdrop-blur-xl sm:px-5">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Durum Özeti + Hızlı Çıkış */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8F5EE]/10 pb-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F4C95D]/35 bg-[#F4C95D]/12 px-2.5 py-1 font-extrabold text-[#F4C95D]">
              Moderatör Çekmecesi
            </span>
            <span className="text-[#B8B4AC]">
              Güvenli Mod:{' '}
              <strong className={roomState.safeModeEnabled ? 'text-[#22E58B]' : 'text-[#F4C95D]'}>
                {roomState.safeModeEnabled ? 'AÇIK' : 'KAPALI'}
              </strong>
            </span>
            <span className="font-scoreboard text-[#B8B4AC]">
              • Bağlantı: <strong className="text-[#F8F5EE]">{roomState.mod.activeConnectionsCount}</strong> • Banlı:{' '}
              <strong className="text-[#F8F5EE]">{roomState.mod.bannedCount}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F8F5EE]/12 px-3 text-xs font-semibold text-[#B8B4AC] transition hover:bg-[#22222B] hover:text-[#F8F5EE]"
            >
              <LogOut className="h-3.5 w-3.5" /> Çıkış
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#F8F5EE]/15 bg-[#18181F] px-3 text-xs font-bold text-[#F8F5EE] transition hover:border-[#F4C95D]/50"
            >
              <ChevronUp className="h-4 w-4" /> Daralt
            </button>
          </div>
        </div>

        {/* Hızlı Oyun Başlatıcı & Ayarlar */}
        <div className="space-y-3 rounded-xl border border-[#F8F5EE]/10 bg-[#18181F] p-4">
          <div className="grid gap-3 lg:grid-cols-12">
            <div className={selectedGame === 'manifest-arena' ? 'lg:col-span-4' : 'lg:col-span-7'}>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#B8B4AC]">
                Sahneye Alınacak Oyun
              </label>
              <select
                value={selectedGame}
                onChange={(e) => setSelectedGame(e.target.value as GameId)}
                className="min-h-[44px] w-full rounded-xl border border-[#F8F5EE]/12 bg-[#08080A] px-3 text-sm font-semibold text-[#F8F5EE] focus:border-[#F4C95D] focus:outline-none"
              >
                {GAME_IDS.map((gid) => (
                  <option key={gid} value={gid}>
                    {GAME_CATALOG[gid].title} — {GAME_CATALOG[gid].subtitle}
                  </option>
                ))}
              </select>
            </div>

            {selectedGame === 'manifest-arena' && (
              <div className="lg:col-span-3">
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#B8B4AC]">
                  Kategori
                </label>
                <select
                  value={arenaCategory}
                  onChange={(e) =>
                    void onModAction({
                      kind: 'update-game-settings',
                      payload: {
                        gameId: 'manifest-arena',
                        settings: { category: e.target.value as ManifestArenaCategory },
                      },
                    })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#F8F5EE]/12 bg-[#08080A] px-3 text-sm font-semibold text-[#F8F5EE] focus:border-[#F4C95D] focus:outline-none"
                >
                  <option value="mixed">Karışık</option>
                  <option value="music-pop">Manifest Müzik &amp; Pop Kültür</option>
                  <option value="gundem-2026">2026 Gündem &amp; Yılbaşı</option>
                </select>
              </div>
            )}

            <div className="flex flex-wrap items-end gap-2 lg:col-span-5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playChime();
                  void onStartGame(
                    selectedGame,
                    selectedGame === 'manifest-arena' ? arenaCategory : undefined
                  );
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F4C95D] px-4 text-xs font-extrabold uppercase tracking-wider text-[#08080A] transition hover:brightness-105 active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Sahneyi Başlat</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setSettingsOpen((v) => !v);
                }}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                  settingsOpen
                    ? 'border-[#F4C95D] bg-[#F4C95D]/15 text-[#F4C95D]'
                    : 'border-[#F8F5EE]/15 bg-[#111115] text-[#F8F5EE] hover:border-[#F8F5EE]/30'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Ayarlar</span>
              </button>
              {roomState.roomPhase === 'in-game' && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    void onModAction({ kind: 'end-game' });
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#F4C95D]/40 bg-[#F4C95D]/12 px-3 text-xs font-bold text-[#F4C95D]"
                >
                  <Trophy className="h-4 w-4" /> Bitir
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  void onModAction({ kind: 'back-to-lobby' });
                }}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#F8F5EE]/15 bg-[#111115] px-3 text-xs font-bold text-[#F8F5EE]"
              >
                <Home className="h-4 w-4" /> Lobi
              </button>
            </div>
          </div>

          {settingsOpen && (
            <GameSettingsPanel
              gameId={selectedGame}
              allSettings={roomState.gameSettings}
              isActiveGame={roomState.activeGame?.gameId === selectedGame}
              onModAction={onModAction}
            />
          )}
        </div>

        {/* Güvenlik ve Oda Politikaları */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({
                kind: 'toggle-safe-mode',
                enabled: !roomState.safeModeEnabled,
              });
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
              roomState.safeModeEnabled
                ? 'border-[#22E58B]/45 bg-[#22E58B]/12 text-[#22E58B]'
                : 'border-[#F4C95D]/40 bg-[#F4C95D]/10 text-[#F4C95D]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Güvenli Mod: {roomState.safeModeEnabled ? 'AÇIK' : 'KAPALI'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({
                kind: 'toggle-room-lock',
                locked: !roomState.roomLocked,
              });
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
              roomState.roomLocked
                ? 'border-[#F4C95D]/50 bg-[#F4C95D]/15 text-[#F4C95D]'
                : 'border-[#F8F5EE]/12 bg-[#18181F] text-[#F8F5EE]'
            }`}
          >
            {roomState.roomLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            Oda: {roomState.roomLocked ? 'KİLİTLİ' : 'AÇIK'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({
                kind: 'toggle-waiting-room',
                enabled: !roomState.waitingRoomEnabled,
              });
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
              roomState.waitingRoomEnabled
                ? 'border-[#C8FF00]/45 bg-[#C8FF00]/12 text-[#C8FF00]'
                : 'border-[#F8F5EE]/12 bg-[#18181F] text-[#F8F5EE]'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Bekleme Odası: {roomState.waitingRoomEnabled ? 'AÇIK' : 'KAPALI'}
          </button>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#F8F5EE]/12 bg-[#18181F] px-3 py-1">
            <span className="text-xs font-bold text-[#B8B4AC]">Genel Skor:</span>
            <select
              value={String(roomState.bestN)}
              onChange={(e) => {
                const val = e.target.value;
                const bestN: BestNSetting =
                  val === 'all' ? 'all' : (Number(val) as 3 | 4 | 5);
                void onModAction({ kind: 'set-best-n', bestN });
              }}
              className="min-h-[34px] rounded-lg bg-[#08080A] px-2 text-xs font-bold text-[#F4C95D] focus:outline-none"
            >
              {BEST_N_VALUES.map((v) => (
                <option key={String(v)} value={String(v)}>
                  {v === 'all' ? 'Tümü' : `En İyi ${v} Oyun`}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playCelebration();
              void onModAction({ kind: 'test-celebration' });
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#F4C95D]/40 bg-[#F4C95D]/12 px-3 text-xs font-bold text-[#F4C95D] transition hover:bg-[#F4C95D]/20"
          >
            <PartyPopper className="h-4 w-4" />
            Test Kutlaması
          </button>
        </div>

        {/* Bekleme Odası Onay Kuyruğu */}
        {roomState.mod.waitingQueue.length > 0 && (
          <div className="rounded-xl border border-[#C8FF00]/35 bg-[#18181F] p-3.5">
            <h4 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#C8FF00]">
              Bekleme Odası Onayı ({roomState.mod.waitingQueue.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              {roomState.mod.waitingQueue.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center gap-2 rounded-xl border border-[#F8F5EE]/12 bg-[#111115] px-3 py-1.5"
                >
                  <span className="text-sm font-bold text-[#F8F5EE]">{w.nickname}</span>
                  <button
                    type="button"
                    aria-label="Kabul Et"
                    onClick={() => {
                      soundEngine.playChime();
                      void onModAction({
                        kind: 'waiting-decision',
                        waitingId: w.id,
                        decision: 'accept',
                      });
                    }}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-[#22E58B] text-[#08080A]"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Reddet"
                    onClick={() => {
                      soundEngine.playPop();
                      void onModAction({
                        kind: 'waiting-decision',
                        waitingId: w.id,
                        decision: 'reject',
                      });
                    }}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-[#FF2E54] text-[#F8F5EE]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Oyuncu Yönetimi / Kick-Ban */}
        <div className="rounded-xl border border-[#F8F5EE]/10 bg-[#18181F] p-3.5">
          <h4 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#B8B4AC]">
            Odadaki Oyuncular ({roomState.players.length})
          </h4>
          {roomState.players.length === 0 ? (
            <p className="text-xs text-[#9A958E]">Henüz sahneye katılan oyuncu yok.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {roomState.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 rounded-xl border border-[#F8F5EE]/10 bg-[#111115] px-2.5 py-1.5 text-xs"
                >
                  <VipAvatarBadge
                    nickname={p.nickname}
                    isModeratorPlayer={p.isModeratorPlayer}
                    isAfk={p.isAfk}
                    isConnected={p.isConnected}
                    size="sm"
                  />
                  <span className="font-bold text-[#F8F5EE]">{p.nickname}</span>
                  {p.isAfk && <span className="text-[#F4C95D]">(İzleyici)</span>}
                  {!p.isConnected && <span className="text-[#FF9CAE]">(Koptu)</span>}

                  {!p.isModeratorPlayer &&
                    (confirmBanId === p.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmBanId(null);
                            soundEngine.playPanic();
                            void onModAction({
                              kind: 'kick-ban-player',
                              playerId: p.id,
                            });
                          }}
                          className="min-h-[32px] rounded-lg bg-[#FF2E54] px-2 font-bold text-[#F8F5EE]"
                        >
                          Banla
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBanId(null)}
                          className="min-h-[32px] rounded-lg bg-[#22222B] px-2 text-[#B8B4AC]"
                        >
                          İptal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmBanId(p.id)}
                        title="Kick & Kalıcı Ban"
                        className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-[#FF2E54] transition hover:bg-[#FF2E54]/15"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                    ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
