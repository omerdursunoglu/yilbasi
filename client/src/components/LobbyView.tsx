import { Portrait } from './games/Portrait.js';
import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Minus,
  ChevronDown,
  Copy,
  Dices,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Play,
  Plus,
  Power,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_CATEGORY_TABS,
  GAME_IDS,
  getGameCategory,
  mergeWithDefaultGameSettings,
  type AllGameSettings,
  type GameCategoryId,
  type GameId,
  type ModActionInput,
  type RoomPublicState,
} from '@yilbasi/shared';
import { GameSettingsPanel } from './GameSettingsPanel.js';
import { VipAvatarBadge } from './ui/VipAvatarBadge.js';
import { GameIcon, STAGE_GAME_THEME } from './ui/GameIcon.js';
import { soundEngine } from '../lib/soundEngine.js';

interface LobbyViewProps {
  roomState: RoomPublicState;
  featuredGameId: GameId;
  onSelectFeaturedGame: (gameId: GameId) => void;
  onStartGame: (gameId: GameId, practiceBots?: number) => Promise<unknown>;
  onModAction: (action: ModActionInput) => Promise<unknown>;
  onLeaveRoom?: () => Promise<void>;
}

function formatSec(sec: number): string {
  return sec === 0 ? 'Süresiz' : `${sec} sn`;
}

function summarizeGameSettings(gameId: GameId, rawAll?: AllGameSettings): string {
  const all = mergeWithDefaultGameSettings(rawAll);
  const s = all[gameId];
  return `${'rounds' in s ? s.rounds : s.questionCount} tur · ${formatSec(s.questionDurationSec)}`;
}
export function LobbyView({
  roomState,
  featuredGameId,
  onSelectFeaturedGame,
  onStartGame,
  onModAction,
  onLeaveRoom,
}: LobbyViewProps) {
  const isMod = Boolean(roomState.mod?.authenticated);
  const [selectedCategory, setSelectedCategory] = useState<GameCategoryId>('all');
  const [editingGameId, setEditingGameId] = useState<GameId | null>(null);
  const [practiceSize, setPracticeSize] = useState(4);
  const [starting, setStarting] = useState(false);
  const [showAllPlayers, setShowAllPlayers] = useState(false);
  const [customPinDraft, setCustomPinDraft] = useState('');
  const [pinCopied, setPinCopied] = useState(false);
  const [pinHidden, setPinHidden] = useState(true);
  const [roomControlsOpen, setRoomControlsOpen] = useState(false);
  const roomControlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!roomControlsOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (roomControlsRef.current && !roomControlsRef.current.contains(e.target as Node)) {
        setRoomControlsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRoomControlsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [roomControlsOpen]);

  const handleCopyRoomPin = async () => {
    const pin = roomState.mod?.entryPin;
    if (!pin) return;
    try {
      await navigator.clipboard?.writeText(pin);
      soundEngine.playChime();
      setPinCopied(true);
      setTimeout(() => setPinCopied(false), 2000);
    } catch {
      soundEngine.playWrong();
    }
  };

  const featuredGame = GAME_CATALOG[featuredGameId];
  const minimumBots = Math.max(1, featuredGame.minPlayers - 1);
  const botCount = Math.max(minimumBots, practiceSize);
  const solo =
    isMod &&
    !roomState.players.some((p) => p.isBot || (p.isConnected && p.id !== roomState.me?.playerId));
  const featuredTheme = STAGE_GAME_THEME[featuredGameId];
  const safeGameSettings = mergeWithDefaultGameSettings(roomState.gameSettings);
  const filteredGameIds = GAME_IDS.filter(
    (gid) => selectedCategory === 'all' || getGameCategory(gid) === selectedCategory,
  );

  const visiblePlayers = showAllPlayers ? roomState.players : roomState.players.slice(0, 12);
  const hiddenPlayersCount = Math.max(0, roomState.players.length - visiblePlayers.length);

  return (
    <div className="stage-surface rounded-[28px] p-5 sm:p-7">
      {/* Üst Karşılama & Hızlı Aksiyonlar */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-5">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-3xl">
            {roomState.me?.nickname ? `Hoş geldin, ${roomState.me.nickname}` : 'Oyun Lobisi'}
          </h1>
          <p className="mt-1 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
            {isMod
              ? roomState.roomActive
                ? 'Oyunu seç ve tek dokunuşla sahneyi başlat.'
                : 'Önce bir parti başlat ve giriş PIN kodunu oluştur.'
              : 'Sıradaki oyun birazdan başlayacak.'}
          </p>

          {roomState.players.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {visiblePlayers.map((p) => {
                const isMe = p.id === roomState.me?.playerId;
                return (
                  <div
                    key={p.id}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2 text-[11px] transition ${
                      isMe ? 'bg-[#FCE2EE] dark:bg-[#471F36]' : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
                    }`}
                  >
                    <VipAvatarBadge
                      nickname={p.nickname}
                      avatarUrl={p.avatarUrl}
                      isModeratorPlayer={p.isModeratorPlayer}
                      isMe={isMe}
                      isAfk={p.isAfk}
                      isConnected={p.isConnected}
                      size="xs"
                    />
                    <span className="min-w-0 truncate font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {p.nickname}
                    </span>
                    {isMe && (
                      <span className="text-[10px] font-bold text-[#C91868] dark:text-[#FF6BB0]">
                        (Sen)
                      </span>
                    )}
                    {p.isAfk && !isMe && (
                      <span className="text-[10px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
                        (İzleyici)
                      </span>
                    )}
                  </div>
                );
              })}

              {hiddenPlayersCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setShowAllPlayers(true);
                  }}
                  className="inline-flex min-h-[28px] items-center rounded-full bg-[#FCE6F0] px-2.5 text-[11px] font-extrabold text-[#C91868] hover:bg-[#FAD6E7] dark:bg-[#3B1A2D] dark:text-[#FF6BB0] dark:hover:bg-[#4A2038]"
                >
                  +{hiddenPlayersCount} kişi daha
                </button>
              )}
              {showAllPlayers && roomState.players.length > 12 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setShowAllPlayers(false);
                  }}
                  className="inline-flex min-h-[28px] items-center rounded-full bg-[#FDF2F7] px-2.5 text-[11px] font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]"
                >
                  Daralt
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isMod && roomState.roomActive && (
            <div ref={roomControlsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setRoomControlsOpen((prev) => !prev);
                }}
                aria-expanded={roomControlsOpen}
                aria-haspopup="true"
                aria-label="Oda ve PIN yönetimi"
                title="Oda ve PIN yönetimi"
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-extrabold transition active:scale-95 ${
                  roomControlsOpen
                    ? 'bg-[#C91868] text-white shadow-sm'
                    : 'bg-[#FDF2F7] text-[#5F2F48] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]'
                }`}
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Oda &amp; PIN</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${roomControlsOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {roomControlsOpen && (
                <div className="absolute left-0 top-full z-30 mt-2 w-[min(calc(100vw-3rem),340px)] rounded-2xl border border-[#C91868]/20 bg-[#FDF2F7] p-3.5 shadow-[0_18px_40px_-12px_rgba(36,11,24,0.28)] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.65)] sm:left-auto sm:right-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <div className="flex items-center gap-2">
                      <KeyRound
                        className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
                        Giriş PIN&apos;i:
                      </span>
                      <span className="font-scoreboard rounded-xl bg-white px-2.5 py-1 text-sm font-extrabold tracking-widest text-[#C91868] dark:bg-[#200E19] dark:text-[#FF6BB0]">
                        {pinHidden
                          ? '•'.repeat(Math.max(4, roomState.mod?.entryPin?.length ?? 4))
                          : roomState.mod?.entryPin}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        setPinHidden((prev) => !prev);
                      }}
                      aria-label={pinHidden ? "Giriş PIN'ini göster" : "Giriş PIN'ini gizle"}
                      aria-pressed={pinHidden}
                      title={pinHidden ? "PIN'i göster" : "PIN'i gizle"}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-white px-2.5 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]"
                    >
                      {pinHidden ? (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Göster</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Gizle</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 border-t border-[#C91868]/10 pt-3 dark:border-[#FF6BB0]/15">
                    <button
                      type="button"
                      onClick={() => void handleCopyRoomPin()}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-[#240B18] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]"
                    >
                      {pinCopied ? (
                        <Check className="h-3.5 w-3.5 text-[#0C7A4D]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{pinCopied ? 'Kopyalandı' : 'Kopyala'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const code = String(Math.floor(1000 + Math.random() * 9000));
                        soundEngine.playChime();
                        void onModAction({ kind: 'set-entry-pin', entryPin: code, enabled: true });
                      }}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]"
                    >
                      <Dices className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Yeni PIN</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRoomControlsOpen(false);
                        void onModAction({ kind: 'show-final-podium' });
                      }}
                      className="col-span-2 inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-[#C91868] px-3 text-xs font-extrabold text-white transition hover:bg-[#B0145A]"
                    >
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Nihai Rankı Göster</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        setRoomControlsOpen(false);
                        void onModAction({ kind: 'close-room' });
                      }}
                      className="col-span-2 inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-[#FFF0F3] px-3 text-xs font-extrabold text-[#9F1239] transition hover:bg-[#FFE4E9] dark:bg-[#43121E] dark:text-[#FDA4AF]"
                    >
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Odayı Kapat</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          {onLeaveRoom && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                void onLeaveRoom();
              }}
              aria-label="Odadan Çık"
              title="Odadan Çık"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#FDF2F7] px-3.5 text-xs font-extrabold text-[#7D4B65] transition hover:bg-[#FFF0F3] hover:text-[#C81E3D] active:scale-95 dark:bg-[#2B1422] dark:text-[#B488A0] dark:hover:bg-[#43121E] dark:hover:text-[#FDA4AF]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Çıkış</span>
            </button>
          )}
        </div>
      </div>

      {/* Yönetici: Oda Kurulumu veya Aktif PIN Yönetimi (Sadece Moda Görünür) */}
      {isMod && !roomState.roomActive && (
        <div className="mb-5 rounded-[22px] border border-[#C91868]/25 bg-[#FDF2F7] p-5 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#C91868] text-white">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                Parti Başlat &amp; PIN Oluştur
              </h2>
              <p className="text-xs font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                Parti başlatılana kadar diğer kullanıcılar odaya giremez.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              type="text"
              maxLength={32}
              value={customPinDraft}
              onChange={(e) => setCustomPinDraft(e.target.value)}
              placeholder="Özel PIN (boş bırakırsan rastgele 4 hane)"
              className="candy-input min-h-[46px] flex-1 rounded-2xl px-4 text-sm font-bold text-[#240B18] placeholder:text-[#7D4B65]/70 dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]/70"
            />
            <button
              type="button"
              onClick={() => {
                soundEngine.playChime();
                const trimmed = customPinDraft.trim();
                void onModAction({
                  kind: 'create-room',
                  ...(trimmed.length >= 2 ? { entryPin: trimmed } : {}),
                });
                setCustomPinDraft('');
              }}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-xs font-extrabold text-white transition hover:bg-[#B0145A] active:scale-95"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Parti Başlat</span>
            </button>
          </div>
        </div>
      )}

      {/* Kategori Filtre Çubuğu & Oyun Seçici (Parti başlatılınca görünür) */}
      {roomState.roomActive && (
        <>
          <div
            role="group"
            aria-label="Oyun kategorileri"
            className="mb-3 flex max-w-full items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {GAME_CATEGORY_TABS.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    soundEngine.playTap();
                    setSelectedCategory(cat.id);
                    const matching = GAME_IDS.filter(
                      (gid) => cat.id === 'all' || getGameCategory(gid) === cat.id,
                    );
                    if (matching.length > 0 && !matching.includes(featuredGameId)) {
                      onSelectFeaturedGame(matching[0]!);
                      setEditingGameId(null);
                    }
                  }}
                  className={`inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-xs font-extrabold transition active:scale-95 ${
                    active
                      ? 'bg-[#C91868] text-white shadow-sm'
                      : 'bg-[#FDF2F7] text-[#5F2F48] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="mb-4 rounded-2xl bg-[#191629] p-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-base">Yayın ligi</strong>
              <span className="rounded-full bg-[#c5df3a] px-3 py-1 text-xs font-extrabold text-[#18172a]">
                5 oyun · {roomState.bestN === 'all' ? '500' : roomState.bestN * 100} puan
              </span>
            </div>
            <p className="mt-2 text-xs leading-5 text-[#e0dced]">
              Her oyun 100 puan değerinde. Tekrarda en iyi skorun korunur.{' '}
              {roomState.bestN === 'all'
                ? 'Tüm farklı oyunlar'
                : 'En iyi ' + roomState.bestN + ' farklı oyunun'}{' '}
              sayılır. Eşit puanlar aynı sırayı paylaşır. Mikrofon gerekmez.
            </p>
            {roomState.overallLeaderboard.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-bold">
                {roomState.overallLeaderboard
                  .filter((e) => e.rank <= 3 || e.playerId === roomState.me?.playerId)
                  .map((e) => (
                    <span key={e.playerId}>
                      #{e.rank} {e.nickname} <b className="text-[#c5df3a]">{e.score}</b>
                    </span>
                  ))}
              </div>
            )}
          </div>
          <div
            role="tablist"
            aria-label="Parti oyunları"
            className="grid grid-cols-2 gap-2 lg:grid-cols-5"
          >
            {filteredGameIds.map((gid) => {
              const g = GAME_CATALOG[gid];
              const theme = STAGE_GAME_THEME[gid];
              const active = gid === featuredGameId;
              return (
                <button
                  key={gid}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    soundEngine.playTap();
                    onSelectFeaturedGame(gid);
                    if (editingGameId && editingGameId !== gid) {
                      setEditingGameId(null);
                    }
                  }}
                  className={`flex flex-col min-h-[102px] items-start gap-2.5 rounded-2xl px-3 py-3 text-left transition active:scale-[0.98] ${
                    active
                      ? 'bg-[#C91868] text-white shadow-[0_10px_22px_-12px_rgba(201,24,104,0.7)]'
                      : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
                  }`}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.2)' : theme.accentSoft,
                      color: active ? '#FFFFFF' : theme.accent,
                    }}
                  >
                    <GameIcon gameId={gid} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 w-full flex-1">
                    <span className="block text-xs font-extrabold leading-tight sm:text-sm">
                      {g.title}
                    </span>
                    <span
                      className={`mt-0.5 block truncate text-[11px] font-bold ${
                        active ? 'text-white/80' : 'text-[#7D4B65] dark:text-[#B488A0]'
                      }`}
                    >
                      {roomState.gameRecords?.[gid] !== undefined
                        ? 'Rekorun · ' + roomState.gameRecords[gid] + '/100'
                        : theme.formatLabel}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Seçili Oyun Detayı & Başlatma Alanı */}
          <div className="mt-4 rounded-[22px] bg-[#FDF2F7] p-5 dark:bg-[#2B1422] sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display break-words text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl">
                    {featuredGame.title}
                  </h2>
                  <span className="font-scoreboard rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]">
                    Min. {featuredGame.minPlayers} kişi
                  </span>
                  {isMod && (
                    <span className="font-scoreboard rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#C91868] dark:bg-[#200E19] dark:text-[#FF6BB0]">
                      {summarizeGameSettings(featuredGameId, safeGameSettings)}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[#5F2F48] dark:text-[#DAB5C9]">
                  {featuredGame.description}
                </p>
                {featuredGameId === 'vampir' && (
                  <div className="mt-3 grid grid-cols-4 gap-1 text-center text-xs font-bold text-[#482444] dark:text-[#ffdef2]">
                    {(['Vampir', 'Şifacı', 'Kâhin', 'Köylü'] as const).map((role) => (
                      <div
                        key={role}
                        className="flex flex-col items-center [&_svg]:h-auto [&_svg]:max-w-full"
                      >
                        <Portrait role={role} />
                        {role}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {isMod ? (
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setEditingGameId(editingGameId === featuredGameId ? null : featuredGameId);
                    }}
                    aria-expanded={editingGameId === featuredGameId}
                    className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl px-4 text-xs font-extrabold transition active:scale-95 ${
                      editingGameId === featuredGameId
                        ? 'bg-[#C5DF3A] text-[#1A2603]'
                        : 'bg-white text-[#240B18] hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C]'
                    }`}
                  >
                    {editingGameId === featuredGameId ? (
                      <>
                        <X className="h-4 w-4" aria-hidden="true" /> Kapat
                      </>
                    ) : (
                      <>
                        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Ayarlar
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSuccess();
                      void onStartGame(featuredGameId);
                    }}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-6 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] sm:flex-initial"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Başlat</span>
                  </button>
                </div>
              ) : (
                <div className="shrink-0 rounded-2xl bg-[#EAF4B6] px-4 py-2.5 text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]">
                  Başlatılmak için hazır
                </div>
              )}
            </div>

            {solo && (
              <div className="mt-4 rounded-2xl bg-[#21192f] p-4 text-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-extrabold">
                      <Bot className="size-5 text-[#d6f45a]" /> Tek kişilik deneme
                    </h3>
                    <p className="mt-1 text-xs text-[#e4d8ef]">
                      Sen ve {botCount} bot · Lig puanın değişmez.
                      {featuredGameId === 'tombala' ? ' Her saniye bir taş çekilir.' : ''}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-xl bg-white/10">
                    <button
                      type="button"
                      className="grid size-11 place-items-center disabled:opacity-30"
                      aria-label="Bot azalt"
                      disabled={starting || botCount <= minimumBots}
                      onClick={() => setPracticeSize(botCount - 1)}
                    >
                      <Minus size={18} />
                    </button>
                    <strong aria-live="polite" className="min-w-6 text-center">
                      {botCount}
                    </strong>
                    <button
                      type="button"
                      className="grid size-11 place-items-center disabled:opacity-30"
                      aria-label="Bot ekle"
                      disabled={starting || botCount >= 12}
                      onClick={() => setPracticeSize(botCount + 1)}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={starting}
                  onClick={async () => {
                    setStarting(true);
                    try {
                      await onStartGame(featuredGameId, botCount);
                    } finally {
                      setStarting(false);
                    }
                  }}
                  className="mt-3 min-h-12 w-full rounded-xl bg-[#d6f45a] px-3 py-2 text-sm font-extrabold text-[#1a2603] disabled:opacity-60"
                >
                  {starting ? 'Masa kuruluyor…' : 'Botlarla oyna · ' + featuredGame.title}
                </button>
              </div>
            )}
            {isMod && editingGameId === featuredGameId && (
              <div className="mt-5 border-t border-[#C91868]/10 pt-5 dark:border-[#FF6BB0]/15">
                <GameSettingsPanel
                  gameId={featuredGameId}
                  allSettings={safeGameSettings}
                  onModAction={onModAction}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
