import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Ban,
  Bot,
  Check,
  Copy,
  Crown,
  Gamepad2,
  Home,
  KeyRound,
  LogOut,
  PartyPopper,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Trophy,
  UserMinus,
  Users,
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
  type ManifestQuizQuestionCount,
  type ModActionInput,
  type RoomPublicState,
} from '@yilbasi/shared';
import { GameSettingsPanel } from './GameSettingsPanel.js';
import { BannedPlayersSection, SecurityPanel } from './SecurityPanel.js';
import { TikTokIcon } from './TikTokLiveFloat.js';
import { Select } from './ui/Select.js';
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

type DrawerTab = 'stage' | 'players' | 'security';

function getRoomPhaseLabel(roomState: RoomPublicState): { label: string; tone: string } {
  if (roomState.roomPhase === 'in-game' && roomState.activeGame) {
    const title = GAME_CATALOG[roomState.activeGame.gameId]?.title ?? 'Oyun';
    return {
      label: roomState.isPaused ? `Duraklatıldı: ${title}` : `Oynanıyor: ${title}`,
      tone: 'bg-[#C5DF3A] text-[#1A2603]',
    };
  }
  if (roomState.roomPhase === 'podium') {
    return {
      label: 'Sonuç Podyumu',
      tone: 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#3B2609] dark:text-[#FCD34D]',
    };
  }
  if (roomState.roomPhase === 'safe-waiting') {
    return {
      label: 'Güvenli Bekleme',
      tone: 'bg-[#FFF0F3] text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]',
    };
  }
  return {
    label: 'Lobide (Hazır)',
    tone: 'bg-[#E6FAF1] text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]',
  };
}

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
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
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
      setConfirmRemoveId(null);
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

  if (!roomState.mod?.authenticated) return null;

  const safeGameSettings = mergeWithDefaultGameSettings(roomState.gameSettings);
  const arenaCategory = safeGameSettings['manifest-arena'].category;
  const quizQuestionCount = safeGameSettings['manifest-quiz'].questionCount;
  const waitingCount = roomState.mod.waitingQueue?.length ?? 0;
  const securityAlertCount =
    (roomState.mod.bannedCount ?? 0) + (roomState.mod.bruteForceLockedCount ?? 0);
  const selectedMeta = GAME_CATALOG[selectedGame];
  const phaseBadge = getRoomPhaseLabel(roomState);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Yönetim Paneli"
        >
          {/* Karartma Arka Planı (Tıklayınca Kapanır) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#240B18]/45 backdrop-blur-[2px] dark:bg-black/65"
            aria-hidden="true"
          />

          {/* Soldan Açılan Panel */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-dvh w-[min(92vw,470px)] flex-col bg-white shadow-[16px_0_48px_-12px_rgba(36,11,24,0.35)] dark:bg-[#1A0B14] dark:shadow-[16px_0_48px_-12px_rgba(0,0,0,0.85)] dark:ring-1 dark:ring-[#FFB6D9]/15"
          >
            {/* Üst Başlık ve Hızlı Bilgi */}
            <div className="shrink-0 border-b border-[#C91868]/12 bg-[#FFF9FC] px-4 pt-4 pb-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-base font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      <Crown className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
                      Yönetim Paneli
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${phaseBadge.tone}`}>
                      {phaseBadge.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                    {roomState.mod.activeConnectionsCount} aktif kişi • {roomState.players.length} sahnede •{' '}
                    {roomState.mod.bannedCount} engelli
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onClose();
                  }}
                  aria-label="Yönetim Panelini Kapat"
                  title="Paneli Kapat (Esc)"
                  className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl bg-[#FDF2F7] text-[#240B18] transition hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Oda Giriş Şifresi (PIN) Hızlı Kopyalama */}
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#C91868]/15 bg-[#FDF2F7] px-3 py-2 dark:border-[#FF6BB0]/15 dark:bg-[#2B1422]">
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                    Oda Giriş Şifresi (İzleyici PIN)
                  </div>
                  <div className="text-[10px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                    {roomState.mod.entryPinEnabled
                      ? 'İzleyiciler bu şifreyi yazarak odaya katılır'
                      : 'Şu an kapalı — herkes şifresiz girebilir'}
                  </div>
                </div>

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
                    title="Giriş şifresini kopyala"
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-extrabold text-[#C91868] shadow-2xs transition hover:bg-[#FCE6F0] dark:bg-[#200E19] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="font-scoreboard tracking-wider">{roomState.mod.entryPin}</span>
                    {pinCopied ? (
                      <Check className="h-3.5 w-3.5 text-[#0C7A4D] dark:text-[#34D399]" aria-hidden="true" />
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
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#FFF0F3] px-2.5 text-[11px] font-extrabold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
                  >
                    <span>Şifre Aç</span>
                  </button>
                )}
              </div>

              {/* Sekmeler */}
              <div
                role="tablist"
                aria-label="Yönetim paneli bölümleri"
                className="mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-[#FDF2F7] p-1 dark:bg-[#2B1422]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'stage'}
                  onClick={() => {
                    soundEngine.playPop();
                    setActiveTab('stage');
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition ${
                    activeTab === 'stage'
                      ? 'bg-white text-[#C91868] shadow-xs dark:bg-[#200E19] dark:text-[#FF6BB0]'
                      : 'text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Oyun &amp; Sahne</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'players'}
                  onClick={() => {
                    soundEngine.playPop();
                    setActiveTab('players');
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-extrabold transition ${
                    activeTab === 'players'
                      ? 'bg-white text-[#C91868] shadow-xs dark:bg-[#200E19] dark:text-[#FF6BB0]'
                      : 'text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Oyuncular</span>
                  {waitingCount > 0 && (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C81E3D] px-1 text-[10px] font-extrabold text-white">
                      {waitingCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'security'}
                  onClick={() => {
                    soundEngine.playPop();
                    setActiveTab('security');
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-extrabold transition ${
                    activeTab === 'security'
                      ? 'bg-white text-[#C91868] shadow-xs dark:bg-[#200E19] dark:text-[#FF6BB0]'
                      : 'text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Güvenlik</span>
                  {securityAlertCount > 0 && (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C81E3D] px-1 text-[10px] font-extrabold text-white">
                      {securityAlertCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Kaydırılabilir İçerik Alanı */}
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {activeTab === 'stage' && (
                <div className="space-y-4">
                  {/* 1. Oyun Seçimi ve Başlatma */}
                  <section className="space-y-3 rounded-2xl border border-[#C91868]/15 bg-[#FDF2F7] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
                        Oyun Seç &amp; Başlat
                      </h3>
                      <p className="mt-0.5 text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                        Oynamak istediğin oyunu seç, istersen süre/tur ayarlarını düzenleyip başlat.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label
                          htmlFor="mod-game-select"
                          className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
                        >
                          Oyun Seçimi
                        </label>
                        <Select
                          id="mod-game-select"
                          wrapperClassName="w-full"
                          value={selectedGame}
                          onChange={(e) => onSelectGame(e.target.value as GameId)}
                          className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-white pl-3 text-sm font-bold text-[#240B18] dark:border-[#FF6BB0]/25 dark:bg-[#200E19] dark:text-[#FCEEF5]"
                        >
                          {GAME_IDS.map((gid) => (
                            <option key={gid} value={gid}>
                              {GAME_CATALOG[gid].title} — {GAME_CATALOG[gid].subtitle}
                            </option>
                          ))}
                        </Select>
                      </div>

                      {selectedMeta && (
                        <div className="rounded-xl bg-white/85 px-3 py-2.5 text-[11px] leading-relaxed text-[#5F2F48] dark:bg-[#200E19]/90 dark:text-[#DAB5C9]">
                          <p className="font-semibold">{selectedMeta.description}</p>
                          <p className="mt-1 font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                            Önerilen en az oyuncu: {selectedMeta.minPlayers} kişi
                          </p>
                        </div>
                      )}

                      {selectedGame === 'manifest-arena' && (
                        <div>
                          <label
                            htmlFor="mod-arena-category"
                            className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
                          >
                            Soru Kategorisi
                          </label>
                          <Select
                            id="mod-arena-category"
                            wrapperClassName="w-full"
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
                            className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-white pl-3 text-sm font-bold text-[#240B18] dark:border-[#FF6BB0]/25 dark:bg-[#200E19] dark:text-[#FCEEF5]"
                          >
                            <option value="mixed">Karışık (Hepsi)</option>
                            <option value="music-pop">Müzik &amp; Pop Kültür</option>
                            <option value="gundem-2026">2026 Gündem &amp; Yılbaşı</option>
                          </Select>
                        </div>
                      )}

                      {selectedGame === 'manifest-quiz' && (
                        <div>
                          <label
                            htmlFor="mod-quiz-count"
                            className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
                          >
                            Soru Sayısı
                          </label>
                          <Select
                            id="mod-quiz-count"
                            wrapperClassName="w-full"
                            value={String(quizQuestionCount)}
                            onChange={(e) =>
                              void onModAction({
                                kind: 'update-game-settings',
                                payload: {
                                  gameId: 'manifest-quiz',
                                  settings: {
                                    questionCount: Number(e.target.value) as ManifestQuizQuestionCount,
                                  },
                                },
                              })
                            }
                            className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-white pl-3 text-sm font-bold text-[#240B18] dark:border-[#FF6BB0]/25 dark:bg-[#200E19] dark:text-[#FCEEF5]"
                          >
                            <option value="10">10 Soru (Hızlı)</option>
                            <option value="15">15 Soru (Standart)</option>
                            <option value="25">25 Soru (Tam Maraton)</option>
                          </Select>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playChime();
                          void onStartGame(
                            selectedGame,
                            selectedGame === 'manifest-arena' ? arenaCategory : undefined
                          );
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#C91868] px-3 text-xs font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98]"
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>{roomState.roomPhase === 'in-game' ? 'Yeni Oyun Başlat' : 'Oyunu Başlat'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPop();
                          setSettingsOpen((v) => !v);
                        }}
                        aria-expanded={settingsOpen}
                        className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition ${
                          settingsOpen
                            ? 'bg-[#C5DF3A] text-[#1A2603]'
                            : 'bg-white text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
                        }`}
                      >
                        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                        <span>Oyun Ayarları</span>
                      </button>
                    </div>

                    {settingsOpen && (
                      <div className="rounded-xl border border-[#C91868]/15 bg-white/75 p-3 dark:border-[#FF6BB0]/18 dark:bg-[#200E19]/75">
                        <GameSettingsPanel
                          gameId={selectedGame}
                          allSettings={safeGameSettings}
                          isActiveGame={roomState.activeGame?.gameId === selectedGame}
                          onModAction={onModAction}
                        />
                      </div>
                    )}

                    {/* Oyun İçi / Sahne Kontrolleri */}
                    <div className="space-y-2 border-t border-[#C91868]/12 pt-3 dark:border-[#FF6BB0]/15">
                      {roomState.roomPhase === 'in-game' && (
                        <div>
                          {confirmAction === 'end-game' ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2.5 dark:bg-[#200E19]">
                              <span className="text-[11px] font-bold text-[#240B18] dark:text-[#FCEEF5]">
                                Puanlar hesaplanıp sonuç ekranına geçilsin mi?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmAction(null);
                                    soundEngine.playPop();
                                    void onModAction({ kind: 'end-game' });
                                  }}
                                  className="min-h-[36px] rounded-lg bg-[#C91868] px-3 text-xs font-extrabold text-white"
                                >
                                  Evet, Bitir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmAction(null)}
                                  className="min-h-[36px] rounded-lg bg-[#FDF2F7] px-2.5 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]"
                                >
                                  İptal
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmAction('end-game')}
                              className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl bg-white px-3 text-xs font-extrabold text-[#C91868] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]"
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Trophy className="h-4 w-4" aria-hidden="true" />
                                Bu Oyunu Bitir
                              </span>
                              <span className="text-[10px] font-semibold opacity-75">Sonuç ekranını göster</span>
                            </button>
                          )}
                        </div>
                      )}

                      {roomState.roomPhase === 'in-game' && confirmAction === 'back-to-lobby' ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2.5 dark:bg-[#200E19]">
                          <span className="text-[11px] font-bold text-[#240B18] dark:text-[#FCEEF5]">
                            Oyun iptal edilip bekleme ekranına dönülsün mü?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmAction(null);
                                soundEngine.playPop();
                                void onModAction({ kind: 'back-to-lobby' });
                              }}
                              className="min-h-[36px] rounded-lg bg-[#C81E3D] px-3 text-xs font-extrabold text-white"
                            >
                              Evet, Lobiye Dön
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction(null)}
                              className="min-h-[36px] rounded-lg bg-[#FDF2F7] px-2.5 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]"
                            >
                              İptal
                            </button>
                          </div>
                        </div>
                      ) : (
                        roomState.roomPhase !== 'lobby' && (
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
                            className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl bg-white px-3 text-xs font-bold text-[#240B18] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Home className="h-4 w-4" aria-hidden="true" />
                              Lobiye Dön
                            </span>
                            <span className="text-[10px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                              Bekleme ekranına geç
                            </span>
                          </button>
                        )
                      )}

                      {roomState.roomActive && roomState.roomPhase !== 'in-game' && (
                        <button
                          type="button"
                          onClick={() => {
                            void onModAction({ kind: 'show-final-podium' });
                          }}
                          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl bg-[#C5DF3A] px-3 text-xs font-extrabold text-[#1A2603] transition hover:bg-[#B7D329]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Trophy className="h-4 w-4" aria-hidden="true" />
                            Büyük Final Sıralaması
                          </span>
                          <span className="text-[10px] font-bold opacity-80">Toplam puan podyumu</span>
                        </button>
                      )}
                    </div>
                  </section>

                  {/* 2. Puanlama Kuralı & Kutlama Testi */}
                  <section className="space-y-3 rounded-2xl border border-[#C91868]/15 bg-[#FDF2F7] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
                        Puanlama &amp; Efektler
                      </h3>
                      <p className="mt-0.5 text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                        Gecenin genel birincisi nasıl hesaplansın?
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#C91868]/12 bg-white p-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
                      <label
                        htmlFor="mod-best-n"
                        className="block text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]"
                      >
                        Genel Sıralama Hesabı
                      </label>
                      <p className="mt-0.5 mb-2 text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                        Oyuncunun toplam puanına tüm oyunları mı yoksa en yüksek puan aldığı oyunları mı sayılsın?
                      </p>
                      <Select
                        id="mod-best-n"
                        wrapperClassName="w-full"
                        iconClassName="text-[#C91868] dark:text-[#FF6BB0]"
                        value={String(roomState.bestN)}
                        onChange={(e) => {
                          const val = e.target.value;
                          const bestN: BestNSetting =
                            val === 'all' ? 'all' : (Number(val) as 3 | 4 | 5);
                          void onModAction({ kind: 'set-best-n', bestN });
                        }}
                        className="min-h-[42px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF2F7] pl-3 text-xs font-extrabold text-[#C91868] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FF6BB0]"
                      >
                        {BEST_N_VALUES.map((v) => (
                          <option key={String(v)} value={String(v)}>
                            {v === 'all' ? 'Tüm oyunların toplamı' : `En yüksek ${v} oyunun toplamı`}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        void onModAction({ kind: 'test-celebration' });
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl bg-white px-3.5 text-xs font-extrabold text-[#C91868] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <PartyPopper className="h-4 w-4" aria-hidden="true" />
                        Konfeti &amp; Kutlama Testi
                      </span>
                      <span className="text-[10px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                        Ekranda konfeti patlatır
                      </span>
                    </button>
                  </section>

                  {/* 3. TikTok Canlı Yayın Linki */}
                  <section className="rounded-2xl border border-[#C91868]/15 bg-[#FDF2F7] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
                    <div className="flex items-center gap-2">
                      <TikTokIcon className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" />
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
                        TikTok Canlı Yayın Linki
                      </h3>
                    </div>
                    <p className="mt-0.5 mb-2.5 text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                      Oyuncuların üstteki TikTok butonuna basınca açacağı canlı yayın adresi.
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        soundEngine.playPop();
                        void onModAction({ kind: 'set-tiktok-live-url', url: liveUrlInput }).then(() => {
                          setLiveUrlSaved(true);
                          window.setTimeout(() => setLiveUrlSaved(false), 2000);
                        });
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={liveUrlInput}
                        onChange={(e) => setLiveUrlInput(e.target.value)}
                        placeholder="https://www.tiktok.com/@kullanici/live"
                        aria-label="TikTok Yayın Linki"
                        className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[#F5CEE0] bg-white px-3 text-xs font-semibold text-[#240B18] placeholder-[#9E6B84] focus:border-[#C91868] focus:outline-none dark:border-[#FF6BB0]/20 dark:bg-[#200E19] dark:text-[#FCEEF5]"
                      />
                      <button
                        type="submit"
                        className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1 rounded-xl bg-[#C91868] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#AD1258] active:scale-95"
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
                  </section>
                </div>
              )}

              {activeTab === 'players' && (
                <div className="space-y-4">
                  {/* Test Bot Modu */}
                  <section className="rounded-2xl border border-[#E9D8F8] bg-[#F8F3FF] p-4 dark:border-[#3D2459] dark:bg-[#221333]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Bot className="h-4 w-4 text-[#7C3AED] dark:text-[#C4B5FD]" aria-hidden="true" />
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4C1D95] dark:text-[#DDD6FE]">
                          Test Bot Modu ({roomState.mod.botCount}/12)
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPop();
                          void onModAction({
                            kind: 'toggle-bot-auto-answer',
                            enabled: !roomState.mod?.botsAutoAnswer,
                          });
                        }}
                        className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-extrabold transition ${
                          roomState.mod.botsAutoAnswer
                            ? 'bg-[#0C7A4D] text-white'
                            : 'bg-white text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]'
                        }`}
                      >
                        {roomState.mod.botsAutoAnswer ? 'Otomatik Cevap: Açık' : 'Otomatik Cevap: Kapalı'}
                      </button>
                    </div>
                    <p className="mt-1 mb-3 text-[11px] font-semibold text-[#5B21B6]/80 dark:text-[#C4B5FD]/80">
                      0 maliyetle oyunları test etmek için odaya anında cevaplayan botlar ekle.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playChime();
                          void onModAction({ kind: 'add-bots', count: 1 });
                        }}
                        disabled={roomState.mod.botCount >= 12}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 text-xs font-extrabold text-white transition hover:bg-[#6D28D9] disabled:opacity-40"
                      >
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>+1 Bot</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playChime();
                          void onModAction({ kind: 'add-bots', count: 4 });
                        }}
                        disabled={roomState.mod.botCount >= 12}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#5B21B6] px-3 text-xs font-extrabold text-white transition hover:bg-[#4C1D95] disabled:opacity-40"
                      >
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>+4 Bot</span>
                      </button>
                      {roomState.mod.botCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPop();
                            void onModAction({ kind: 'clear-bots' });
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-[#C81E3D] transition hover:bg-[#FFF0F3] dark:bg-[#2B1422] dark:text-[#FB7185] dark:hover:bg-[#43121E]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Botları Temizle</span>
                        </button>
                      )}
                    </div>
                  </section>

                  {/* Bekleme Odası */}
                  {roomState.mod.waitingQueue.length > 0 && (
                    <section className="rounded-2xl bg-[#EAF4B6] p-4 dark:bg-[#2B3709]">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1A2603] dark:text-[#DDF46E]">
                        Onay Bekleyenler ({roomState.mod.waitingQueue.length})
                      </h3>
                      <p className="mt-0.5 mb-3 text-[11px] font-semibold text-[#3B4E0A] dark:text-[#C5DF3A]">
                        Bekleme odası açık olduğu için bu kişiler içeri girmek için onayını bekliyor.
                      </p>
                      <div className="space-y-2">
                        {roomState.mod.waitingQueue.map((w) => (
                          <div
                            key={w.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 dark:bg-[#200E19]"
                          >
                            <span className="truncate text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                              {w.nickname}
                            </span>
                            <div className="flex shrink-0 items-center gap-1.5">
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
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#0C7A4D] px-2.5 text-xs font-extrabold text-white"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Kabul Et</span>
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
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#C81E3D] px-2.5 text-xs font-extrabold text-white"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reddet</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Odadaki Oyuncular */}
                  <section className="rounded-2xl border border-[#C91868]/15 bg-[#FDF2F7] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
                      Odadaki Oyuncular ({roomState.players.length})
                    </h3>
                    <p className="mt-0.5 mb-3 text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                      Şu an sahnede olan herkes. Birini engellemeden odadan silmek için <strong>Çıkar</strong>&apos;a, tekrar girmesini yasaklamak için <strong>Engelle</strong>&apos;ye bas.
                    </p>

                    {roomState.players.length === 0 ? (
                      <div className="rounded-xl bg-white/80 px-3 py-4 text-center text-xs font-semibold text-[#7D4B65] dark:bg-[#200E19]/80 dark:text-[#B488A0]">
                        Henüz sahneye katılan oyuncu yok.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {roomState.players.map((p) => (
                          <div
                            key={p.id}
                            className="rounded-xl border border-[#C91868]/10 bg-white px-3 py-2 text-xs dark:border-[#FF6BB0]/15 dark:bg-[#200E19]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <VipAvatarBadge
                                  nickname={p.nickname}
                                  avatarUrl={p.avatarUrl}
                                  isModeratorPlayer={p.isModeratorPlayer}
                                  isAfk={p.isAfk}
                                  isConnected={p.isConnected}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="truncate font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                                      {p.nickname}
                                    </span>
                                    {p.isBot && (
                                      <span className="rounded-md bg-[#EDE9FE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#6D28D9] dark:bg-[#3B1F5E] dark:text-[#DDD6FE]">
                                        BOT
                                      </span>
                                    )}
                                    {p.isModeratorPlayer && (
                                      <span className="rounded-md bg-[#FCE6F0] px-1.5 py-0.5 text-[10px] font-extrabold text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
                                        Yönetici
                                      </span>
                                    )}
                                    {p.isAfk && (
                                      <span className="rounded-md bg-[#FFF8EB] px-1.5 py-0.5 text-[10px] font-bold text-[#B45309] dark:bg-[#3B2609] dark:text-[#FBBF24]">
                                        Mola / İzliyor
                                      </span>
                                    )}
                                    {!p.isConnected && (
                                      <span className="rounded-md bg-[#FFF0F3] px-1.5 py-0.5 text-[10px] font-bold text-[#C81E3D] dark:bg-[#43121E] dark:text-[#FB7185]">
                                        Bağlantı Koptu
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {!p.isModeratorPlayer && confirmBanId !== p.id && confirmRemoveId !== p.id && (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmBanId(null);
                                      setConfirmRemoveId(p.id);
                                    }}
                                    aria-label={`${p.nickname} oyuncusunu engellemeden odadan çıkar`}
                                    title="Engellemeden Odadan Sil"
                                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-[11px] font-extrabold text-[#5F2F48] transition hover:bg-[#FDF2F7] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:bg-[#2B1422] dark:hover:text-[#FCEEF5]"
                                  >
                                    <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Çıkar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmRemoveId(null);
                                      setBanScope(
                                        roomState.mod?.securitySettings?.defaultBanScope ?? 'device'
                                      );
                                      setBanDurationMin(null);
                                      setConfirmBanId(p.id);
                                    }}
                                    aria-label={`${p.nickname} oyuncusunu odadan çıkar ve engelle`}
                                    title="Odadan Çıkar ve Engelle"
                                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-[11px] font-extrabold text-[#C81E3D] transition hover:bg-[#FFF0F3] dark:text-[#FB7185] dark:hover:bg-[#43121E]"
                                  >
                                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Engelle</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {!p.isModeratorPlayer && confirmRemoveId === p.id && (
                              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FDF2F7] p-2.5 dark:bg-[#2B1422]">
                                <span className="text-[11px] font-bold text-[#240B18] dark:text-[#FCEEF5]">
                                  <strong>{p.nickname}</strong> odadan silinsin mi? (Engellenmez, isterse tekrar katılabilir)
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveId(null)}
                                    className="min-h-[34px] rounded-lg bg-white px-3 text-[11px] font-bold text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]"
                                  >
                                    Vazgeç
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmRemoveId(null);
                                      soundEngine.playPop();
                                      void onModAction({
                                        kind: 'remove-player',
                                        playerId: p.id,
                                      });
                                    }}
                                    className="min-h-[34px] rounded-lg bg-[#C91868] px-3 text-[11px] font-extrabold text-white"
                                  >
                                    Evet, Çıkar
                                  </button>
                                </div>
                              </div>
                            )}

                            {!p.isModeratorPlayer && confirmBanId === p.id && (
                              <div className="mt-2.5 space-y-2 rounded-xl bg-[#FDF2F7] p-2.5 dark:bg-[#2B1422]">
                                <div className="text-[11px] font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                                  {p.nickname} nasıl engellensin?
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <Select
                                    compact
                                    wrapperClassName="w-full"
                                    aria-label="Engel kapsamı"
                                    value={banScope}
                                    onChange={(e) => setBanScope(e.target.value as DefaultBanScope)}
                                    className="min-h-[36px] w-full rounded-lg bg-white pl-2 text-[11px] font-extrabold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                                  >
                                    <option value="device">Sadece Bu Cihaz</option>
                                    <option value="ip-and-device">Cihaz + İnternet (IP)</option>
                                  </Select>
                                  <Select
                                    compact
                                    wrapperClassName="w-full"
                                    aria-label="Engel süresi"
                                    value={banDurationMin === null ? 'perm' : String(banDurationMin)}
                                    onChange={(e) =>
                                      setBanDurationMin(
                                        e.target.value === 'perm' ? null : Number(e.target.value)
                                      )
                                    }
                                    className="min-h-[36px] w-full rounded-lg bg-white pl-2 text-[11px] font-extrabold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
                                  >
                                    <option value="5">5 dakika</option>
                                    <option value="15">15 dakika</option>
                                    <option value="60">1 saat</option>
                                    <option value="perm">Kalıcı (Süresiz)</option>
                                  </Select>
                                </div>
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmBanId(null)}
                                    className="min-h-[34px] rounded-lg bg-white px-3 text-[11px] font-bold text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]"
                                  >
                                    Vazgeç
                                  </button>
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
                                    className="min-h-[34px] rounded-lg bg-[#C81E3D] px-3 text-[11px] font-extrabold text-white"
                                  >
                                    Onayla ve Çıkar
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Engellenen Kişiler */}
                  <BannedPlayersSection
                    activeBans={roomState.mod.activeBans ?? []}
                    serverNow={serverNow}
                    onModAction={onModAction}
                  />
                </div>
              )}

              {activeTab === 'security' && (
                <SecurityPanel
                  roomState={roomState}
                  serverNow={serverNow}
                  onModAction={onModAction}
                />
              )}
            </div>

            {/* Alt Çıkış Çubuğu */}
            <div className="shrink-0 border-t border-[#C91868]/12 bg-[#FFF9FC] px-4 py-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
              {confirmAction === 'logout' ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#240B18] dark:text-[#FCEEF5]">
                    Yönetici oturumu kapatılsın mı?
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="min-h-[38px] rounded-xl bg-[#FDF2F7] px-3 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]"
                    >
                      İptal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmAction(null);
                        void onLogout();
                      }}
                      className="min-h-[38px] rounded-xl bg-[#C81E3D] px-3 text-xs font-extrabold text-white"
                    >
                      Evet, Çıkış Yap
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmAction('logout')}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#FDF2F7] px-3 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Yönetici Oturumunu Kapat</span>
                </button>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
