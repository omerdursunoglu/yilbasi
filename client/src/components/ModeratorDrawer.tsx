import { useState } from 'react';
import {
  AlertOctagon,
  Ban,
  Check,
  ChevronUp,
  Home,
  Lock,
  LogOut,
  PartyPopper,
  Pause,
  Play,
  ShieldCheck,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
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
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [confirmBanId, setConfirmBanId] = useState<string | null>(null);

  if (!roomState.mod?.authenticated) return null;

  const arenaCategory = roomState.gameSettings['manifest-arena'].category;

  return (
    <>
      {/* Her zaman erişilebilir acil panik çubuğu (Ece paneli kapalı olsa da tek dokunuşta) */}
      <div className="border-b border-rose-500/25 bg-[#160A28]/95 px-3 py-2 sm:px-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFD166]/15 px-2.5 py-1 font-bold text-[#FFD166]">
              👑 Ece Moderatör Aktif
            </span>
            <span className="text-purple-200/75">
              Güvenli Mod:{' '}
              <strong className={roomState.safeModeEnabled ? 'text-[#06D6A0]' : 'text-amber-300'}>
                {roomState.safeModeEnabled ? 'AÇIK' : 'KAPALI'}
              </strong>
            </span>
            <span className="hidden text-purple-200/75 sm:inline">
              • Bağlantı: <strong>{roomState.mod.activeConnectionsCount}</strong> • Banlı:{' '}
              <strong>{roomState.mod.bannedCount}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {roomState.roomPhase === 'in-game' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void onModAction({ kind: 'toggle-pause', paused: !roomState.isPaused })
                  }
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/15"
                >
                  {roomState.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  <span>{roomState.isPaused ? 'Devam' : 'Duraklat'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onModAction({ kind: 'next-step' })}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#9D4EDD]/40 bg-[#9D4EDD]/25 px-3 text-xs font-bold text-purple-100 hover:bg-[#9D4EDD]/40"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>Sonraki</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void onModAction({ kind: 'panic-clear' })}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-extrabold tracking-wide text-white shadow-lg shadow-rose-600/35 transition hover:bg-rose-500 active:scale-95"
            >
              <AlertOctagon className="h-4 w-4" />
              <span>EKRANI TEMİZLE</span>
            </button>
          </div>
        </div>
      </div>

      {/* Genişletilebilir Ece Kontrol Paneli */}
      {open && (
        <div className="border-b border-[#FF2E93]/30 bg-[#140A26] px-3 py-4 sm:px-5">
          <div className="mx-auto max-w-6xl space-y-5">
            {/* Oyun Başlatma ve Oyun Ayarları */}
            <div className="space-y-3 rounded-2xl border border-white/10 bg-[#1B0E33] p-4">
              <div className="grid gap-3 lg:grid-cols-12">
                <div className={selectedGame === 'manifest-arena' ? 'lg:col-span-4' : 'lg:col-span-7'}>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-purple-200/75">
                    Oyun Seç
                  </label>
                  <select
                    value={selectedGame}
                    onChange={(e) => setSelectedGame(e.target.value as GameId)}
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D071A] px-3 text-sm font-semibold text-white"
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
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-purple-200/75">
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
                      className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D071A] px-3 text-sm font-semibold text-white"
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
                    onClick={() =>
                      void onStartGame(
                        selectedGame,
                        selectedGame === 'manifest-arena' ? arenaCategory : undefined
                      )
                    }
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF2E93] to-[#9D4EDD] px-4 text-sm font-extrabold text-white hover:brightness-110"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Oyunu Başlat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen((v) => !v)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold ${
                      settingsOpen
                        ? 'border-[#FFD166]/60 bg-[#FFD166]/15 text-[#FFD166]'
                        : 'border-white/15 bg-white/5 text-purple-100'
                    }`}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <span>Ayarlar</span>
                  </button>
                  {roomState.roomPhase === 'in-game' && (
                    <button
                      type="button"
                      onClick={() => void onModAction({ kind: 'end-game' })}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#FFD166]/40 bg-[#FFD166]/15 px-3 text-xs font-bold text-[#FFD166]"
                    >
                      <Trophy className="h-4 w-4" /> Bitir
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onModAction({ kind: 'back-to-lobby' })}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-purple-100"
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

            {/* Güvenlik ve Oda Ayarları */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  void onModAction({
                    kind: 'toggle-safe-mode',
                    enabled: !roomState.safeModeEnabled,
                  })
                }
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
                  roomState.safeModeEnabled
                    ? 'border-[#06D6A0]/50 bg-[#06D6A0]/15 text-[#06D6A0]'
                    : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Güvenli Mod (Ön Onay): {roomState.safeModeEnabled ? 'AÇIK' : 'KAPALI'}
              </button>

              <button
                type="button"
                onClick={() =>
                  void onModAction({
                    kind: 'toggle-room-lock',
                    locked: !roomState.roomLocked,
                  })
                }
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
                  roomState.roomLocked
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-white/5 text-purple-100'
                }`}
              >
                {roomState.roomLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                Odayı Kilitle: {roomState.roomLocked ? 'KİLİTLİ' : 'AÇIK'}
              </button>

              <button
                type="button"
                onClick={() =>
                  void onModAction({
                    kind: 'toggle-waiting-room',
                    enabled: !roomState.waitingRoomEnabled,
                  })
                }
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
                  roomState.waitingRoomEnabled
                    ? 'border-[#FF2E93]/50 bg-[#FF2E93]/20 text-[#FF70A6]'
                    : 'border-white/15 bg-white/5 text-purple-100'
                }`}
              >
                <UserCheck className="h-4 w-4" />
                Bekleme Odası: {roomState.waitingRoomEnabled ? 'AÇIK' : 'KAPALI'}
              </button>

              <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1">
                <span className="text-xs font-bold text-purple-200/75">Genel Skor En İyi:</span>
                <select
                  value={String(roomState.bestN)}
                  onChange={(e) => {
                    const val = e.target.value;
                    const bestN: BestNSetting =
                      val === 'all' ? 'all' : (Number(val) as 3 | 4 | 5);
                    void onModAction({ kind: 'set-best-n', bestN });
                  }}
                  className="min-h-[36px] rounded-lg bg-[#0D071A] px-2 text-xs font-bold text-[#FFD166]"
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
                onClick={() => void onModAction({ kind: 'test-celebration' })}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#FFD166]/40 bg-[#FFD166]/15 px-3.5 text-xs font-bold text-[#FFD166]"
              >
                <PartyPopper className="h-4 w-4" />
                Test Kutlaması
              </button>

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/15 px-3 text-xs font-semibold text-purple-200/80 hover:bg-white/10"
                >
                  <LogOut className="h-4 w-4" /> Çıkış
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/15 px-3 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <ChevronUp className="h-4 w-4" /> Daralt
                </button>
              </div>
            </div>

            {/* Bekleme Odası Kuyruğu */}
            {roomState.mod.waitingQueue.length > 0 && (
              <div className="rounded-2xl border border-[#FF2E93]/35 bg-[#1D0F36] p-3.5">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#FF70A6]">
                  Bekleme Odası Onay Bekleyenler ({roomState.mod.waitingQueue.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {roomState.mod.waitingQueue.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#120926] px-3 py-1.5"
                    >
                      <span className="text-sm font-bold text-white">{w.nickname}</span>
                      <button
                        type="button"
                        onClick={() =>
                          void onModAction({
                            kind: 'waiting-decision',
                            waitingId: w.id,
                            decision: 'accept',
                          })
                        }
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-[#06D6A0] text-[#081A14]"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onModAction({
                            kind: 'waiting-decision',
                            waitingId: w.id,
                            decision: 'reject',
                          })
                        }
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-rose-600 text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Oyuncu Yönetimi / Kick-Ban */}
            <div className="rounded-2xl border border-white/10 bg-[#1B0E33] p-3.5">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-purple-200/75">
                Odadaki Oyuncular ({roomState.players.length})
              </h4>
              {roomState.players.length === 0 ? (
                <p className="text-xs text-purple-200/60">Henüz odaya katılan oyuncu yok.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {roomState.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#110824] px-3 py-1.5 text-xs"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: p.avatarColor }}
                      />
                      <span className="font-bold text-white">{p.nickname}</span>
                      {p.isModeratorPlayer && <span className="text-[#FFD166]">👑</span>}
                      {p.isAfk && <span className="text-amber-300">(İzleyici)</span>}
                      {!p.isConnected && <span className="text-rose-300">(Koptu)</span>}

                      {!p.isModeratorPlayer && (
                        confirmBanId === p.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmBanId(null);
                                void onModAction({
                                  kind: 'kick-ban-player',
                                  playerId: p.id,
                                });
                              }}
                              className="min-h-[32px] rounded-lg bg-rose-600 px-2 font-bold text-white"
                            >
                              Banla!
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmBanId(null)}
                              className="min-h-[32px] rounded-lg bg-white/10 px-2 text-purple-200"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmBanId(p.id)}
                            title="Kick & Kalıcı Ban"
                            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/20"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
