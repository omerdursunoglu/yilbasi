import { useEffect, useState } from 'react';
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
  mergeWithDefaultGameSettings,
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
  selectedGame: GameId;
  onSelectGame: (gameId: GameId) => void;
  onClose: () => void;
  onStartGame: (gameId: GameId, category?: ManifestArenaCategory) => Promise<unknown>;
  onModAction: (action: ModActionInput) => Promise<unknown>;
  onLogout: () => Promise<void>;
}

type DrawerTab = 'stage' | 'security' | 'players';

export function ModeratorDrawer({
  open,
  roomState,
  selectedGame,
  onSelectGame,
  onClose,
  onStartGame,
  onModAction,
  onLogout,
}: ModeratorDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('stage');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmBanId, setConfirmBanId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'end-game' | 'back-to-lobby' | 'logout' | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmAction(null);
      setConfirmBanId(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!roomState.mod?.authenticated || !open) return null;

  const safeGameSettings = mergeWithDefaultGameSettings(roomState.gameSettings);
  const arenaCategory = safeGameSettings['manifest-arena'].category;
  const waitingCount = roomState.mod.waitingQueue?.length ?? 0;

  return (
    <div
      role="region"
      aria-label="Moderatör Çekmecesi"
      className="relative z-30 border-b-2 border-[#C91868]/20 bg-[#FFF9FC]/96 px-3 py-4 shadow-xl backdrop-blur-xl sm:px-5"
    >
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#C91868]/12 pb-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FCE9F2] px-3 py-1 font-extrabold text-[#C91868]">
              Ece Moderatör Çekmecesi
            </span>
            <span className="font-scoreboard font-bold text-[#5F2F48]">
              Bağlantı: <strong className="text-[#240B18]">{roomState.mod.activeConnectionsCount}</strong> • Banlı:{' '}
              <strong className="text-[#240B18]">{roomState.mod.bannedCount}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {confirmAction === 'logout' ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction(null);
                    void onLogout();
                  }}
                  className="min-h-[44px] rounded-xl bg-[#C81E3D] px-3 text-xs font-extrabold text-white"
                >
                  Çıkışı Onayla
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="min-h-[44px] rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#5F2F48]"
                >
                  İptal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmAction('logout')}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#5F2F48] transition hover:text-[#240B18]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Çıkış
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#C91868]/25 bg-white px-3 text-xs font-extrabold text-[#240B18] transition hover:border-[#C91868]"
            >
              <ChevronUp className="h-4 w-4" aria-hidden="true" /> Daralt
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Moderatör yönetim sekmeleri"
          className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stage'}
            onClick={() => {
              soundEngine.playPop();
              setActiveTab('stage');
            }}
            className={`min-h-[44px] rounded-xl px-2 text-xs font-extrabold transition ${
              activeTab === 'stage'
                ? 'bg-[#C91868] text-white shadow-xs'
                : 'text-[#5F2F48] hover:text-[#240B18]'
            }`}
          >
            Sahne &amp; Oyun
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'security'}
            onClick={() => {
              soundEngine.playPop();
              setActiveTab('security');
            }}
            className={`min-h-[44px] rounded-xl px-2 text-xs font-extrabold transition ${
              activeTab === 'security'
                ? 'bg-[#C91868] text-white shadow-xs'
                : 'text-[#5F2F48] hover:text-[#240B18]'
            }`}
          >
            Oda &amp; Güvenlik
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'players'}
            onClick={() => {
              soundEngine.playPop();
              setActiveTab('players');
            }}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition ${
              activeTab === 'players'
                ? 'bg-[#C91868] text-white shadow-xs'
                : 'text-[#5F2F48] hover:text-[#240B18]'
            }`}
          >
            <span>Oyuncular ({roomState.players.length})</span>
            {waitingCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C81E3D] px-1 text-[10px] font-extrabold text-white">
                {waitingCount}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'stage' && (
          <div className="space-y-3 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4">
            <div className="grid gap-3 lg:grid-cols-12">
              <div className={selectedGame === 'manifest-arena' ? 'lg:col-span-4' : 'lg:col-span-7'}>
                <label
                  htmlFor="mod-game-select"
                  className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F2F48]"
                >
                  Sahneye Alınacak Oyun
                </label>
                <select
                  id="mod-game-select"
                  value={selectedGame}
                  onChange={(e) => onSelectGame(e.target.value as GameId)}
                  className="min-h-[44px] w-full rounded-xl border-2 border-[#C91868]/20 bg-white px-3 text-sm font-bold text-[#240B18] focus:border-[#C91868]"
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
                  <label
                    htmlFor="mod-arena-category"
                    className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F2F48]"
                  >
                    Kategori
                  </label>
                  <select
                    id="mod-arena-category"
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
                    className="min-h-[44px] w-full rounded-xl border-2 border-[#C91868]/20 bg-white px-3 text-sm font-bold text-[#240B18] focus:border-[#C91868]"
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
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C91868] px-4 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#AD1258] active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Sahneyi Başlat</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setSettingsOpen((v) => !v);
                  }}
                  aria-expanded={settingsOpen}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition ${
                    settingsOpen
                      ? 'border-[#9FB922] bg-[#C5DF3A] text-[#1A2603]'
                      : 'border-[#C91868]/20 bg-white text-[#240B18] hover:border-[#C91868]'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Ayarlar</span>
                </button>

                {roomState.roomPhase === 'in-game' &&
                  (confirmAction === 'end-game' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmAction(null);
                          soundEngine.playPop();
                          void onModAction({ kind: 'end-game' });
                        }}
                        className="min-h-[44px] rounded-xl bg-[#C91868] px-3 text-xs font-extrabold text-white"
                      >
                        Oyunu Bitir?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-[44px] rounded-xl border border-[#C91868]/20 bg-white px-2.5 text-xs font-bold text-[#5F2F48]"
                      >
                        İptal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('end-game')}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#C91868]/30 bg-white px-3 text-xs font-extrabold text-[#C91868]"
                    >
                      <Trophy className="h-4 w-4" aria-hidden="true" /> Bitir
                    </button>
                  ))}

                {roomState.roomPhase === 'in-game' && confirmAction === 'back-to-lobby' ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmAction(null);
                        soundEngine.playPop();
                        void onModAction({ kind: 'back-to-lobby' });
                      }}
                      className="min-h-[44px] rounded-xl bg-[#C81E3D] px-3 text-xs font-extrabold text-white"
                    >
                      Lobiye Dön?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="min-h-[44px] rounded-xl border border-[#C91868]/20 bg-white px-2.5 text-xs font-bold text-[#5F2F48]"
                    >
                      İptal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (roomState.roomPhase === 'in-game') {
                        setConfirmAction('back-to-lobby');
                      } else {
                        soundEngine.playPop();
                        void onModAction({ kind: 'back-to-lobby' });
                      }
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#C91868]/20 bg-white px-3 text-xs font-bold text-[#240B18]"
                  >
                    <Home className="h-4 w-4" aria-hidden="true" /> Lobi
                  </button>
                )}
              </div>
            </div>

            {settingsOpen && (
              <GameSettingsPanel
                gameId={selectedGame}
                allSettings={safeGameSettings}
                isActiveGame={roomState.activeGame?.gameId === selectedGame}
                onModAction={onModAction}
              />
            )}
          </div>
        )}

        {activeTab === 'security' && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                void onModAction({
                  kind: 'toggle-safe-mode',
                  enabled: !roomState.safeModeEnabled,
                });
              }}
              aria-pressed={roomState.safeModeEnabled}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold transition ${
                roomState.safeModeEnabled
                  ? 'border-[#0C7A4D] bg-[#D8F8EA] text-[#06472C]'
                  : 'border-[#B45309]/40 bg-[#FFF8EB] text-[#78350F]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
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
              aria-pressed={roomState.roomLocked}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold transition ${
                roomState.roomLocked
                  ? 'border-[#B45309] bg-[#FFF8EB] text-[#78350F]'
                  : 'border-[#C91868]/20 bg-white text-[#240B18]'
              }`}
            >
              {roomState.roomLocked ? (
                <Lock className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Unlock className="h-4 w-4" aria-hidden="true" />
              )}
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
              aria-pressed={roomState.waitingRoomEnabled}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold transition ${
                roomState.waitingRoomEnabled
                  ? 'border-[#9FB922] bg-[#C5DF3A] text-[#1A2603]'
                  : 'border-[#C91868]/20 bg-white text-[#240B18]'
              }`}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              Bekleme Odası: {roomState.waitingRoomEnabled ? 'AÇIK' : 'KAPALI'}
            </button>

            <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C91868]/20 bg-white px-3 py-1">
              <label htmlFor="mod-best-n" className="text-xs font-bold text-[#5F2F48]">
                Genel Skor:
              </label>
              <select
                id="mod-best-n"
                value={String(roomState.bestN)}
                onChange={(e) => {
                  const val = e.target.value;
                  const bestN: BestNSetting =
                    val === 'all' ? 'all' : (Number(val) as 3 | 4 | 5);
                  void onModAction({ kind: 'set-best-n', bestN });
                }}
                className="min-h-[36px] rounded-lg bg-[#FDF0F6] px-2 text-xs font-extrabold text-[#C91868]"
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
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C91868]/30 bg-white px-3.5 text-xs font-extrabold text-[#C91868] hover:bg-[#FCE9F2]"
            >
              <PartyPopper className="h-4 w-4" aria-hidden="true" />
              Test Kutlaması
            </button>
          </div>
        )}

        {activeTab === 'players' && (
          <div className="space-y-3">
            {roomState.mod.waitingQueue.length > 0 && (
              <div className="rounded-2xl border border-[#9FB922] bg-[#ECF5B8] p-4">
                <h4 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#1A2603]">
                  Bekleme Odası Onayı ({roomState.mod.waitingQueue.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {roomState.mod.waitingQueue.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center gap-2 rounded-xl border border-[#1A2603]/15 bg-white px-3 py-1.5"
                    >
                      <span className="text-sm font-extrabold text-[#240B18]">{w.nickname}</span>
                      <button
                        type="button"
                        aria-label={`${w.nickname} oyuncusunu kabul et`}
                        onClick={() => {
                          soundEngine.playChime();
                          void onModAction({
                            kind: 'waiting-decision',
                            waitingId: w.id,
                            decision: 'accept',
                          });
                        }}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#0C7A4D] text-white"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${w.nickname} oyuncusunu reddet`}
                        onClick={() => {
                          soundEngine.playPop();
                          void onModAction({
                            kind: 'waiting-decision',
                            waitingId: w.id,
                            decision: 'reject',
                          });
                        }}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#C81E3D] text-white"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4">
              <h4 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#5F2F48]">
                Odadaki Oyuncular ({roomState.players.length})
              </h4>
              {roomState.players.length === 0 ? (
                <p className="text-xs font-semibold text-[#7D4B65]">
                  Henüz sahneye katılan oyuncu yok.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {roomState.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 rounded-xl border border-[#C91868]/15 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <VipAvatarBadge
                        nickname={p.nickname}
                        isModeratorPlayer={p.isModeratorPlayer}
                        isAfk={p.isAfk}
                        isConnected={p.isConnected}
                        size="sm"
                      />
                      <span className="font-extrabold text-[#240B18]">{p.nickname}</span>
                      {p.isAfk && <span className="font-bold text-[#B45309]">(İzleyici)</span>}
                      {!p.isConnected && <span className="font-bold text-[#C81E3D]">(Koptu)</span>}

                      {!p.isModeratorPlayer &&
                        (confirmBanId === p.id ? (
                          <div className="flex items-center gap-1.5">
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
                              className="min-h-[44px] rounded-xl bg-[#C81E3D] px-2.5 font-extrabold text-white"
                            >
                              Banla
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmBanId(null)}
                              className="min-h-[44px] rounded-xl bg-[#FDF0F6] px-2.5 font-bold text-[#5F2F48]"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmBanId(p.id)}
                            aria-label={`${p.nickname} oyuncusunu odadan çıkar ve kalıcı yasakla`}
                            title="Kick & Kalıcı Ban"
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#C81E3D] transition hover:bg-[#FFF0F3]"
                          >
                            <Ban className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
