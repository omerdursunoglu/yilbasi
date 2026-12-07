import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Check, Copy, Disc3, LogOut, Play, SlidersHorizontal, Users, X } from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_IDS,
  mergeWithDefaultGameSettings,
  type AllGameSettings,
  type GameId,
  type ModActionInput,
  type RoomPublicState,
} from '@yilbasi/shared';
import { GameSettingsPanel } from './GameSettingsPanel.js';
import { BorderBeam } from './ui/BorderBeam.js';
import { SpotlightTiltCard } from './ui/SpotlightTiltCard.js';
import { VipAvatarBadge } from './ui/VipAvatarBadge.js';
import { GameIcon, STAGE_GAME_THEME } from './ui/GameIcon.js';
import { soundEngine } from '../lib/soundEngine.js';

interface LobbyViewProps {
  roomState: RoomPublicState;
  featuredGameId: GameId;
  onSelectFeaturedGame: (gameId: GameId) => void;
  onStartGame: (gameId: GameId) => Promise<unknown>;
  onModAction: (action: ModActionInput) => Promise<unknown>;
  onLeaveRoom?: () => Promise<void>;
}

function formatSec(sec: number): string {
  return sec === 0 ? 'Mod Geçişli' : `${sec} sn`;
}

function summarizeGameSettings(gameId: GameId, rawAll?: AllGameSettings): string {
  const all = mergeWithDefaultGameSettings(rawAll);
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

export function LobbyView({
  roomState,
  featuredGameId,
  onSelectFeaturedGame,
  onStartGame,
  onModAction,
  onLeaveRoom,
}: LobbyViewProps) {
  const isMod = Boolean(roomState.mod?.authenticated);
  const [editingGameId, setEditingGameId] = useState<GameId | null>(null);
  const [showAllPlayers, setShowAllPlayers] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const featuredGame = GAME_CATALOG[featuredGameId];
  const featuredTheme = STAGE_GAME_THEME[featuredGameId];
  const deckGames = GAME_IDS.filter((gid) => gid !== featuredGameId);
  const safeGameSettings = mergeWithDefaultGameSettings(roomState.gameSettings);

  const visiblePlayers = showAllPlayers ? roomState.players : roomState.players.slice(0, 8);
  const hiddenPlayersCount = Math.max(0, roomState.players.length - visiblePlayers.length);

  const handleCopyInvite = async () => {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(window.location.href);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const temp = document.createElement('textarea');
        temp.value = window.location.href;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        copied = document.execCommand('copy');
        document.body.removeChild(temp);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      soundEngine.playChime();
      setCopyStatus('copied');
    } else {
      soundEngine.playWrong();
      setCopyStatus('failed');
    }
    setTimeout(() => setCopyStatus('idle'), 2600);
  };

  return (
    <div className="space-y-5">
      {/* 1. TOZ PEMBE NOW PLAYING / GECENİN ANA SAHNESİ (iPod & Krom İlhamlı) */}
      <section aria-label="Gecenin Ana Sahnesi">
        <SpotlightTiltCard
          spotlightColor={featuredTheme.accentSoft}
          enableTilt={editingGameId !== featuredGameId}
          className="pink-stage-card rounded-3xl"
        >
          <BorderBeam
            colorFrom="#EC5298"
            colorTo="#C5DF3A"
            durationSec={6.5}
          />

          <div className="chrome-bar relative z-10 flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 sm:px-7">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-2xl border shadow-xs"
                style={{
                  borderColor: `${featuredTheme.accent}40`,
                  backgroundColor: '#FFF9FC',
                  color: featuredTheme.accent,
                }}
              >
                <GameIcon gameId={featuredGameId} className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#C91868]">
                  <Disc3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>GECENİN ANA SAHNESİ</span>
                </div>
                <div className="text-xs font-bold text-[#5F2F48]">
                  {featuredTheme.formatLabel} • Min. {featuredGame.minPlayers} kişi
                </div>
              </div>
            </div>

            <span className="font-scoreboard rounded-xl border border-[#C91868]/20 bg-[#FFF9FC] px-3 py-1 text-[11px] font-bold text-[#5F2F48]">
              {summarizeGameSettings(featuredGameId, safeGameSettings)}
            </span>
          </div>

          <div className="relative z-10 p-5 sm:p-7">
            <div className="grid gap-5 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <motion.h2
                  key={featuredGame.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="font-display text-2xl font-extrabold text-[#240B18] sm:text-4xl"
                >
                  {featuredGame.title}
                </motion.h2>
                <p
                  className="mt-1 text-sm font-extrabold"
                  style={{ color: featuredTheme.accent }}
                >
                  {featuredGame.subtitle}
                </p>
                <p className="mt-2.5 text-sm font-semibold leading-relaxed text-[#5F2F48]">
                  {featuredGame.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 md:col-span-5 md:justify-end">
                {isMod ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playSuccess();
                        void onStartGame(featuredGameId);
                      }}
                      className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-6 text-sm font-extrabold uppercase tracking-wider text-white shadow-[0_12px_24px_-10px_rgba(201,24,104,0.55)] transition hover:bg-[#AD1258] active:scale-[0.97] md:flex-initial"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>SAHNEYİ BAŞLAT</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTap();
                        setEditingGameId(editingGameId === featuredGameId ? null : featuredGameId);
                      }}
                      aria-label="Oyun Ayarları"
                      aria-expanded={editingGameId === featuredGameId}
                      className={`inline-flex min-h-[52px] items-center gap-1.5 rounded-2xl border px-4 text-xs font-extrabold transition active:scale-95 ${
                        editingGameId === featuredGameId
                          ? 'border-[#9FB922] bg-[#C5DF3A] text-[#1A2603]'
                          : 'border-[#C91868]/25 bg-[#FDF0F6] text-[#240B18] hover:border-[#C91868]'
                      }`}
                    >
                      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                      <span>Ayarlar</span>
                    </button>
                  </>
                ) : (
                  <div className="rounded-2xl border border-[#9FB922]/50 bg-[#ECF5B8] px-4 py-3 text-xs font-extrabold text-[#1A2603]">
                    Oyun kuralları önizlemesi • Başlatmak için Ece bekleniyor
                  </div>
                )}
              </div>
            </div>

            {isMod && editingGameId === featuredGameId && (
              <div className="mt-5 border-t border-[#C91868]/15 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#C91868]">
                    Canlı Sahne Ayarları
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingGameId(null)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#5F2F48] hover:text-[#240B18]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" /> Kapat
                  </button>
                </div>
                <GameSettingsPanel
                  gameId={featuredGameId}
                  allSettings={safeGameSettings}
                  onModAction={onModAction}
                />
              </div>
            )}
          </div>
        </SpotlightTiltCard>
      </section>

      {/* 2. ASİMETRİK BENTO OYUN DESTESİ */}
      <section aria-label="Diğer Parti Oyunları" className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.1em] text-[#5F2F48] sm:text-sm sm:tracking-[0.12em]">
            <span className="sm:hidden">{isMod ? 'Sahne Destesi' : 'Gecenin Oyunları'}</span>
            <span className="hidden sm:inline">
              {isMod ? 'Sahne Destesi — Seçmek İçin Dokun' : 'Gecenin Oyunları — Kuralları İncele'}
            </span>
          </h3>
          <span className="font-scoreboard shrink-0 whitespace-nowrap text-[11px] font-bold text-[#7D4B65]">
            <span className="md:hidden">Kaydır → • </span>
            {GAME_IDS.length} OYUN
          </span>
        </div>

        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-6 md:overflow-visible md:pb-0">
          {deckGames.map((gid, idx) => {
            const g = GAME_CATALOG[gid];
            const theme = STAGE_GAME_THEME[gid];
            const isWideBento = idx < 2;

            return (
              <div
                key={gid}
                className={`min-w-[260px] snap-start sm:min-w-[290px] md:min-w-0 ${
                  isWideBento ? 'md:col-span-3' : 'md:col-span-2'
                }`}
              >
                <SpotlightTiltCard spotlightColor={theme.accentSoft} className="h-full rounded-2xl">
                  <button
                    type="button"
                    aria-label={`${g.title} oyununu incele`}
                    onClick={() => {
                      soundEngine.playWhoosh();
                      onSelectFeaturedGame(gid);
                    }}
                    className="pink-card group relative flex h-full w-full flex-col justify-between rounded-2xl p-4 text-left transition hover:border-[#C91868]/45 active:scale-[0.98]"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-4 top-0 h-[3px] rounded-full opacity-80 transition-opacity group-hover:opacity-100"
                      style={{ backgroundColor: theme.accent }}
                    />

                    <div className="relative z-10 w-full">
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className="flex h-11 w-11 items-center justify-center rounded-2xl border transition-transform duration-200 group-hover:scale-105"
                          style={{
                            borderColor: `${theme.accent}35`,
                            backgroundColor: theme.accentSoft,
                            color: theme.accent,
                          }}
                        >
                          <GameIcon gameId={gid} className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <span className="font-scoreboard rounded-lg bg-[#FDF0F6] px-2 py-0.5 text-[11px] font-bold text-[#7D4B65]">
                          Min {g.minPlayers}
                        </span>
                      </div>

                      <h4 className="font-display mt-3.5 text-lg font-extrabold text-[#240B18] group-hover:text-[#C91868]">
                        {g.title}
                      </h4>
                      <p className="mt-0.5 text-xs font-extrabold" style={{ color: theme.accent }}>
                        {g.subtitle}
                      </p>
                      {isWideBento && (
                        <p className="mt-2 line-clamp-2 text-xs font-semibold leading-relaxed text-[#5F2F48]">
                          {g.description}
                        </p>
                      )}
                    </div>

                    <div className="relative z-10 mt-4 flex w-full items-center justify-between border-t border-[#C91868]/10 pt-3 text-[11px] font-bold text-[#7D4B65]">
                      <span className="truncate pr-2">{theme.formatLabel}</span>
                      <span className="shrink-0 font-extrabold text-[#C91868]">
                        {isMod ? 'Sahneye Al →' : 'İncele →'}
                      </span>
                    </div>
                  </button>
                </SpotlightTiltCard>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. TOZ PEMBE VIP HAYRAN & OYUNCU SAHNESİ */}
      <section className="pink-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#C5DF3A] px-3 py-1 text-[11px] font-extrabold text-[#1A2603]">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#1A2603]" />
              <span>SAHNE LOBİSİ HAZIR</span>
            </div>
            <h1 className="font-display mt-2.5 text-2xl font-extrabold text-[#240B18] sm:text-3xl">
              {roomState.me?.nickname
                ? `Hoş Geldin, ${roomState.me.nickname}`
                : 'Yayıncı Sahne Lobisi'}
            </h1>
            <p className="mt-1 max-w-xl text-sm font-semibold text-[#5F2F48]">
              {isMod
                ? 'Yukarıdan oyunu seçip tek dokunuşla yayını başlatabilirsin.'
                : 'Ece birazdan gecenin sıradaki oyununu başlatacak. Parti biletin aktif.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl border px-3.5 text-xs font-extrabold transition active:scale-95 ${
                copyStatus === 'copied'
                  ? 'border-[#0C7A4D] bg-[#D8F8EA] text-[#06472C]'
                  : copyStatus === 'failed'
                    ? 'border-[#C81E3D] bg-[#FFF0F3] text-[#9F1239]'
                    : 'border-[#C91868]/25 bg-[#FDF0F6] text-[#240B18] hover:border-[#C91868] hover:text-[#C91868]'
              }`}
            >
              {copyStatus === 'copied' ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : copyStatus === 'failed' ? (
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {copyStatus === 'copied'
                  ? 'Link Kopyalandı'
                  : copyStatus === 'failed'
                    ? 'Kopyalanamadı — Adres Çubuğunu Kullan'
                    : 'Davet Linkini Kopyala'}
              </span>
            </button>

            <div className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#C91868]/18 bg-[#FDF0F6] px-3.5">
              <Users className="h-4 w-4 text-[#C91868]" aria-hidden="true" />
              <span className="font-scoreboard text-sm font-extrabold text-[#240B18]">
                {roomState.players.length}
              </span>
            </div>

            {onLeaveRoom && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  void onLeaveRoom();
                }}
                aria-label="Odadan Çık"
                title="Giriş ekranına dön / farklı rumuzla gir"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#C91868]/20 bg-white px-3.5 text-xs font-extrabold text-[#5F2F48] transition hover:border-[#C81E3D]/45 hover:text-[#C81E3D] active:scale-95"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Çıkış</span>
              </button>
            )}
          </div>
        </div>

        {/* VIP Sahne Oyuncu Kartları */}
        <div className="mt-5 flex flex-wrap gap-2">
          {visiblePlayers.map((p) => {
            const isMe = p.id === roomState.me?.playerId;
            return (
              <div
                key={p.id}
                className={`inline-flex items-center gap-2.5 rounded-2xl border px-3 py-1.5 transition ${
                  isMe
                    ? 'border-[#C91868] bg-[#FCE9F2]'
                    : 'border-[#C91868]/15 bg-[#FFFDFD]'
                }`}
              >
                <VipAvatarBadge
                  nickname={p.nickname}
                  isModeratorPlayer={p.isModeratorPlayer}
                  isMe={isMe}
                  isAfk={p.isAfk}
                  isConnected={p.isConnected}
                  size="sm"
                />
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-extrabold text-[#240B18]">{p.nickname}</span>
                  <span className="text-[10px] font-bold text-[#7D4B65]">
                    {p.isModeratorPlayer
                      ? 'Sahne Sunucusu'
                      : isMe
                        ? 'Sen'
                        : p.isAfk
                          ? 'İzleyici'
                          : 'Parti VIP'}
                  </span>
                </div>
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
              className="inline-flex min-h-[44px] items-center rounded-2xl border border-[#C91868]/30 bg-[#FCE9F2] px-3.5 text-xs font-extrabold text-[#C91868] transition hover:border-[#C91868]"
            >
              Tümünü Gör (+{hiddenPlayersCount})
            </button>
          )}
          {showAllPlayers && roomState.players.length > 8 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                setShowAllPlayers(false);
              }}
              className="inline-flex min-h-[44px] items-center rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] px-3.5 text-xs font-bold text-[#5F2F48] hover:text-[#240B18]"
            >
              Daralt
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
