import { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  ChevronUp,
  Copy,
  Home,
  KeyRound,
  LogOut,
  PartyPopper,
  Play,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import {
  BEST_N_VALUES,
  GAME_CATALOG,
  GAME_IDS,
  mergeWithDefaultGameSettings,
  type BestNSetting,
  type DefaultBanScope,
  type GameId,
  type ManifestArenaCategory,
  type ModActionInput,
  type RoomPublicState,
} from '@yilbasi/shared';
import { GameSettingsPanel } from './GameSettingsPanel.js';
import { SecurityPanel } from './SecurityPanel.js';
import { TikTokIcon } from './TikTokLiveFloat.js';
import { VipAvatarBadge } from './ui/VipAvatarBadge.js';
import { soundEngine } from '../lib/soundEngine.js';

interface ModeratorDrawerProps {
  open: boolean;
  roomState: RoomPublicState;
  serverNow: number;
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
  serverNow,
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
  const [banScope, setBanScope] = useState<DefaultBanScope>('device');
  const [banDurationMin, setBanDurationMin] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<'end-game' | 'back-to-lobby' | 'logout' | null>(null);
  const [pinCopied, setPinCopied] = useState(false);
  const [liveUrlInput, setLiveUrlInput] = useState(roomState.tiktokLiveUrl);
  const [liveUrlSaved, setLiveUrlSaved] = useState(false);

  useEffect(() => {
    setLiveUrlInput(roomState.tiktokLiveUrl);
  }, [roomState.tiktokLiveUrl]);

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
  const securityAlertCount =
    (roomState.mod.bannedCount ?? 0) + (roomState.mod.bruteForceLockedCount ?? 0);

  return (
    <div
      role="region"
      aria-label="Moderatör Çekmecesi"
      className="relative z-30 bg-white/95 px-3 py-4 shadow-[0_18px_40px_-18px_rgba(136,20,74,0.22)] backdrop-blur-xl dark:bg-[#200E19]/95 dark:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7)] dark:ring-1 dark:ring-[#FFB6D9]/10 sm:px-5"
    >
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="rounded-full bg-[#FCE6F0] px-3 py-1 font-extrabold text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
              Ece Yönetim Paneli
            </span>
            <span className="font-scoreboard font-bold text-[#7D4B65] dark:text-[#B488A0]">
              {roomState.mod.activeConnectionsCount} bağlantı • {roomState.mod.bannedCount} engelli
            </span>
            {roomState.mod.entryPinEnabled ? (
              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    try {
                      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                        await navigator.clipboard.writeText(roomState.mod?.entryPin ?? '');
                        soundEngine.playChime();
                        setPinCopied(true);
                        setTimeout(() => setPinCopied(false), 1800);
                      }
                    } catch {
                      soundEngine.playWrong();
                    }
                  })();
                }}
                title="TikTok DM için giriş PIN kodunu kopyala"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2F7] px-2.5 py-1 text-[11px] font-extrabold text-[#240B18] transition hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
              >
                <KeyRound className="h-3 w-3 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
                <span className="font-scoreboard tracking-wider">DM PIN: {roomState.mod.entryPin}</span>
                {pinCopied ? (
                  <Check className="h-3 w-3 text-[#0C7A4D] dark:text-[#34D399]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3 opacity-70" aria-hidden="true" />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setActiveTab('security');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#FFF0F3] px-2.5 py-1 text-[11px] font-extrabold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
              >
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                <span>DM PIN: Kapalı</span>
              </button>
            )}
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
                  className="min-h-[40px] rounded-xl bg-[#C81E3D] px-3 text-xs font-extrabold text-white"
                >
                  Çıkışı Onayla
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="min-h-[40px] rounded-xl bg-[#FDF2F7] px-3 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]"
                >
                  İptal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmAction('logout')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FDF2F7] px-3 text-xs font-bold text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Çıkış
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#FDF2F7] px-3 text-xs font-extrabold text-[#240B18] transition hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
            >
              <ChevronUp className="h-4 w-4" aria-hidden="true" /> Kapat
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Moderatör yönetim sekmeleri"
          className="grid grid-cols-3 gap-1 rounded-2xl bg-[#FDF2F7] p-1 dark:bg-[#2B1422]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stage'}
            onClick={() => {
              soundEngine.playPop();
              setActiveTab('stage');
            }}
            className={`min-h-[42px] rounded-xl px-1.5 text-[11px] font-extrabold leading-tight transition sm:px-2 sm:text-xs ${
              activeTab === 'stage'
                ? 'bg-white text-[#C91868] shadow-xs dark:bg-[#200E19] dark:text-[#FF6BB0]'
                : 'text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]'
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
            className={`flex min-h-[42px] flex-wrap items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-extrabold leading-tight transition sm:gap-1.5 sm:px-2 sm:text-xs ${
              activeTab === 'security'
                ? 'bg-white text-[#C91868] shadow-xs dark:bg-[#200E19] dark:text-[#FF6BB0]'
                : 'text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]'
            }`}
          >
            <span>Güvenlik &amp; Oda</span>
            {securityAlertCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C81E3D] px-1 text-[10px] font-extrabold text-white">
                {securityAlertCount}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'players'}
            onClick={() => {
              soundEngine.playPop();
              setActiveTab('players');
            }}
            className={`flex min-h-[42px] flex-wrap items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-extrabold leading-tight transition sm:gap-1.5 sm:px-2 sm:text-xs ${
              activeTab === 'players'
                ? 'bg-white text-[#C91868] shadow-xs dark:bg-[#200E19] dark:text-[#FF6BB0]'
                : 'text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]'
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
          <div className="space-y-3 rounded-2xl bg-[#FDF2F7] p-4 dark:bg-[#2B1422]">
            <div className="grid gap-3 lg:grid-cols-12">
              <div className={selectedGame === 'manifest-arena' ? 'lg:col-span-4' : 'lg:col-span-7'}>
                <label
                  htmlFor="mod-game-select"
                  className="mb-1.5 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
                >
                  Oyun Seçimi
                </label>
                <select
                  id="mod-game-select"
                  value={selectedGame}
                  onChange={(e) => onSelectGame(e.target.value as GameId)}
                  className="min-h-[44px] w-full rounded-xl bg-white px-3 text-sm font-bold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                >
                  {GAME_IDS.map((gid) => (
                    <option key={gid} value={gid}>
                      {GAME_CATALOG[gid].title}
                    </option>
                  ))}
                </select>
              </div>

              {selectedGame === 'manifest-arena' && (
                <div className="lg:col-span-3">
                  <label
                    htmlFor="mod-arena-category"
                    className="mb-1.5 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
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
                    className="min-h-[44px] w-full rounded-xl bg-white px-3 text-sm font-bold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                  >
                    <option value="mixed">Karışık</option>
                    <option value="music-pop">Müzik &amp; Pop Kültür</option>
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
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C91868] px-4 text-xs font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Başlat</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setSettingsOpen((v) => !v);
                  }}
                  aria-expanded={settingsOpen}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition ${
                    settingsOpen
                      ? 'bg-[#C5DF3A] text-[#1A2603]'
                      : 'bg-white text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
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
                        Bitir?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-[44px] rounded-xl bg-white px-2.5 text-xs font-bold text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]"
                      >
                        İptal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('end-game')}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-white px-3 text-xs font-extrabold text-[#C91868] hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]"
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
                      className="min-h-[44px] rounded-xl bg-white px-2.5 text-xs font-bold text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]"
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
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-white px-3 text-xs font-bold text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
                  >
                    <Home className="h-4 w-4" aria-hidden="true" /> Lobi
                  </button>
                )}

                {roomState.roomActive && roomState.roomPhase !== 'in-game' && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playCelebration();
                      void onModAction({ kind: 'show-final-podium' });
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#C5DF3A] px-3 text-xs font-extrabold text-[#1A2603] hover:bg-[#B7D329]"
                  >
                    <Trophy className="h-4 w-4" aria-hidden="true" /> Nihai Rank
                  </button>
                )}
              </div>
            </div>

            {settingsOpen && (
              <div className="pt-2">
                <GameSettingsPanel
                  gameId={selectedGame}
                  allSettings={safeGameSettings}
                  isActiveGame={roomState.activeGame?.gameId === selectedGame}
                  onModAction={onModAction}
                />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                soundEngine.playPop();
                void onModAction({ kind: 'set-tiktok-live-url', url: liveUrlInput }).then(() => {
                  setLiveUrlSaved(true);
                  window.setTimeout(() => setLiveUrlSaved(false), 2000);
                });
              }}
              className="flex flex-col gap-2 rounded-2xl border border-[#F5CEE0] bg-[#FDF2F7]/75 p-3 dark:border-[#FF6BB0]/15 dark:bg-[#2B1422]/75 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2 shrink-0">
                <TikTokIcon className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" />
                <span className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                  TikTok Yayın Linki
                </span>
              </div>
              <input
                type="text"
                value={liveUrlInput}
                onChange={(e) => setLiveUrlInput(e.target.value)}
                placeholder="https://www.tiktok.com/@kullanici/live"
                aria-label="TikTok Yayın Linki"
                className="min-h-[38px] flex-1 rounded-xl border border-[#F5CEE0] bg-white px-3 text-xs font-semibold text-[#240B18] placeholder-[#9E6B84] focus:border-[#C91868] focus:outline-none dark:border-[#FF6BB0]/20 dark:bg-[#200E19] dark:text-[#FCEEF5]"
              />
              <button
                type="submit"
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1 rounded-xl bg-[#C91868] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#AD1258] active:scale-95"
              >
                {liveUrlSaved ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" /> Kaydedildi
                  </>
                ) : (
                  'Kaydet'
                )}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#FDF2F7] p-4 dark:bg-[#2B1422]">
              <div className="flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-3 dark:bg-[#200E19]">
                <label htmlFor="mod-best-n" className="text-xs font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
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
                  className="min-h-[36px] rounded-lg bg-[#FDF2F7] px-2 text-xs font-extrabold text-[#C91868] dark:bg-[#2B1422] dark:text-[#FF6BB0]"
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-extrabold text-[#C91868] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]"
              >
                <PartyPopper className="h-4 w-4" aria-hidden="true" />
                Kutlama Testi
              </button>
            </div>

            <SecurityPanel
              roomState={roomState}
              serverNow={serverNow}
              onModAction={onModAction}
            />
          </div>
        )}

        {activeTab === 'players' && (
          <div className="space-y-3">
            {roomState.mod.waitingQueue.length > 0 && (
              <div className="rounded-2xl bg-[#EAF4B6] p-4 dark:bg-[#2B3709]">
                <h4 className="mb-2.5 text-xs font-extrabold text-[#1A2603] dark:text-[#DDF46E]">
                  Bekleme Odası ({roomState.mod.waitingQueue.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {roomState.mod.waitingQueue.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center gap-2 rounded-2xl bg-white py-1 pl-3 pr-1 dark:bg-[#200E19]"
                    >
                      <span className="text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                        {w.nickname}
                      </span>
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
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-[#0C7A4D] text-white"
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
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-[#C81E3D] text-white"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-[#FDF2F7] p-4 dark:bg-[#2B1422]">
              <h4 className="mb-2.5 text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
                Odadaki Oyuncular ({roomState.players.length})
              </h4>
              {roomState.players.length === 0 ? (
                <p className="text-xs font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                  Henüz sahneye katılan oyuncu yok.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {roomState.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 rounded-full bg-white py-1 pl-1.5 pr-2 text-xs dark:bg-[#200E19]"
                    >
                      <VipAvatarBadge
                        nickname={p.nickname}
                        avatarUrl={p.avatarUrl}
                        isModeratorPlayer={p.isModeratorPlayer}
                        isAfk={p.isAfk}
                        isConnected={p.isConnected}
                        size="sm"
                      />
                      <span className="font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                        {p.nickname}
                      </span>
                      {p.isAfk && (
                        <span className="font-bold text-[#B45309] dark:text-[#FBBF24]">
                          (İzleyici)
                        </span>
                      )}
                      {!p.isConnected && (
                        <span className="font-bold text-[#C81E3D] dark:text-[#FB7185]">
                          (Koptu)
                        </span>
                      )}

                      {!p.isModeratorPlayer &&
                        (confirmBanId === p.id ? (
                          <div className="flex flex-wrap items-center gap-1">
                            <select
                              aria-label="Engel kapsamı"
                              value={banScope}
                              onChange={(e) => setBanScope(e.target.value as DefaultBanScope)}
                              className="min-h-[36px] rounded-full bg-[#FDF2F7] px-2 text-[11px] font-extrabold text-[#240B18] dark:bg-[#2B1422] dark:text-[#FCEEF5]"
                            >
                              <option value="device">Sadece Cihaz</option>
                              <option value="ip-and-device">Cihaz + IP</option>
                            </select>
                            <select
                              aria-label="Engel süresi"
                              value={banDurationMin === null ? 'perm' : String(banDurationMin)}
                              onChange={(e) =>
                                setBanDurationMin(
                                  e.target.value === 'perm' ? null : Number(e.target.value)
                                )
                              }
                              className="min-h-[36px] rounded-full bg-[#FDF2F7] px-2 text-[11px] font-extrabold text-[#240B18] dark:bg-[#2B1422] dark:text-[#FCEEF5]"
                            >
                              <option value="5">5 dk</option>
                              <option value="15">15 dk</option>
                              <option value="60">1 saat</option>
                              <option value="perm">Kalıcı</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmBanId(null);
                                soundEngine.playPanic();
                                void onModAction({
                                  kind: 'kick-ban-player',
                                  playerId: p.id,
                                  scope: banScope,
                                  durationMinutes: banDurationMin,
                                });
                              }}
                              className="min-h-[36px] rounded-full bg-[#C81E3D] px-2.5 font-extrabold text-white"
                            >
                              Engelle
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmBanId(null)}
                              className="min-h-[36px] rounded-full bg-[#FDF2F7] px-2.5 font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setBanScope(
                                roomState.mod?.securitySettings?.defaultBanScope ?? 'device'
                              );
                              setBanDurationMin(null);
                              setConfirmBanId(p.id);
                            }}
                            aria-label={`${p.nickname} oyuncusunu odadan çıkar ve engelle`}
                            title="Oyuncuyu Engelle"
                            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-[#C81E3D] transition hover:bg-[#FFF0F3] dark:text-[#FB7185] dark:hover:bg-[#43121E]"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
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
