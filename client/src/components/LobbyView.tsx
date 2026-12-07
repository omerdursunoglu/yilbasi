import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Play, SlidersHorizontal, Users, X } from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_IDS,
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
  const [featuredGameId, setFeaturedGameId] = useState<GameId>('manifest-arena');
  const [editingGameId, setEditingGameId] = useState<GameId | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const featuredGame = GAME_CATALOG[featuredGameId];
  const featuredTheme = STAGE_GAME_THEME[featuredGameId];
  const deckGames = GAME_IDS.filter((gid) => gid !== featuredGameId);

  const handleCopyInvite = async () => {
    soundEngine.playChime();
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. VIP Karşılama & Sahne Oyuncuları Bento Kartı */}
      <section className="vip-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#C8FF00]">
              <span className="h-2 w-2 rounded-full bg-[#C8FF00] shadow-[0_0_8px_rgba(200,255,0,0.85)]" />
              <span>SAHNE LOBİSİ HAZIR</span>
            </div>
            <h1 className="font-display mt-2 text-2xl font-extrabold text-[#F8F5EE] sm:text-3xl">
              Hoş Geldin, {roomState.me?.nickname}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-[#B8B4AC]">
              {isMod
                ? 'Aşağıdaki oyun destesinden bir sahne seç, ana sahnede incele ve tek dokunuşla yayını başlat.'
                : 'Ece birazdan gecenin sıradaki oyununu sahneye alacak. VIP biletin aktif, hazırda bekle.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-xs font-extrabold transition active:scale-95 ${
                copiedLink
                  ? 'border-[#22E58B]/50 bg-[#22E58B]/15 text-[#22E58B]'
                  : 'border-[#F8F5EE]/15 bg-[#18181F] text-[#F8F5EE] hover:border-[#F4C95D]/50 hover:text-[#F4C95D]'
              }`}
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedLink ? 'Link Kopyalandı' : 'Davet Linkini Kopyala'}</span>
            </button>

            <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#F8F5EE]/10 bg-[#18181F] px-3">
              <Users className="h-4 w-4 text-[#F4C95D]" />
              <span className="font-scoreboard text-sm font-extrabold text-[#F8F5EE]">
                {roomState.players.length}
              </span>
            </div>
          </div>
        </div>

        {/* VIP Sahne Oyuncu Kartları */}
        <div className="mt-5 flex flex-wrap gap-2">
          {roomState.players.map((p) => {
            const isMe = p.id === roomState.me?.playerId;
            return (
              <div
                key={p.id}
                className={`inline-flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 transition ${
                  isMe
                    ? 'border-[#C8FF00]/45 bg-[#C8FF00]/8'
                    : 'border-[#F8F5EE]/10 bg-[#18181F]'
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
                  <span className="text-xs font-bold text-[#F8F5EE]">{p.nickname}</span>
                  <span className="text-[10px] font-medium text-[#9A958E]">
                    {p.isModeratorPlayer
                      ? 'Sahne Sunucusu'
                      : isMe
                        ? 'Sen'
                        : p.isAfk
                          ? 'İzleyici'
                          : 'VIP Oyuncu'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. GECENİN ANA SAHNESİ (Hero Spotlight Kartı + BorderBeam + 3D Tilt) */}
      <section aria-label="Gecenin Ana Sahnesi">
        <SpotlightTiltCard
          spotlightColor={featuredTheme.accentSoft}
          className="vip-stage-card rounded-2xl"
        >
          <BorderBeam
            colorFrom={featuredTheme.accent}
            colorTo="#C8FF00"
            durationSec={6.5}
          />

          <div className="relative z-10 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8F5EE]/10 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl border"
                  style={{
                    borderColor: `${featuredTheme.accent}55`,
                    backgroundColor: featuredTheme.accentSoft,
                    color: featuredTheme.accent,
                  }}
                >
                  <GameIcon gameId={featuredGameId} className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F4C95D]">
                    GECENİN ANA SAHNESİ
                  </div>
                  <div className="text-xs font-semibold text-[#B8B4AC]">
                    {featuredTheme.formatLabel} • Min. {featuredGame.minPlayers} kişi
                  </div>
                </div>
              </div>

              <span className="font-scoreboard rounded-lg border border-[#F8F5EE]/10 bg-[#111115] px-2.5 py-1 text-[11px] font-bold text-[#B8B4AC]">
                {summarizeGameSettings(featuredGameId, roomState.gameSettings)}
              </span>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <motion.h2
                  key={featuredGame.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="font-display text-2xl font-extrabold text-[#F8F5EE] sm:text-4xl"
                >
                  {featuredGame.title}
                </motion.h2>
                <p
                  className="mt-1 text-sm font-bold"
                  style={{ color: featuredTheme.accent }}
                >
                  {featuredGame.subtitle}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#B8B4AC]">
                  {featuredGame.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 md:col-span-5 md:justify-end">
                {isMod ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playChime();
                        void onStartGame(featuredGameId);
                      }}
                      className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F4C95D] px-6 text-sm font-extrabold uppercase tracking-wider text-[#08080A] shadow-[0_12px_28px_-10px_rgba(244,201,93,0.55)] transition hover:brightness-105 active:scale-[0.97] md:flex-initial"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>SAHNEYİ BAŞLAT</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        setEditingGameId(editingGameId === featuredGameId ? null : featuredGameId);
                      }}
                      aria-label="Oyun Ayarları"
                      className={`inline-flex min-h-[52px] items-center gap-1.5 rounded-xl border px-4 text-xs font-bold transition active:scale-95 ${
                        editingGameId === featuredGameId
                          ? 'border-[#C8FF00] bg-[#C8FF00]/15 text-[#C8FF00]'
                          : 'border-[#F8F5EE]/15 bg-[#111115] text-[#F8F5EE] hover:border-[#F4C95D]/50'
                      }`}
                    >
                      <SlidersHorizontal className="h-4 w-4" />
                      <span>Ayarlar</span>
                    </button>
                  </>
                ) : (
                  <div className="rounded-xl border border-[#F8F5EE]/10 bg-[#111115] px-4 py-3 text-xs font-semibold text-[#B8B4AC]">
                    Seçili oyun önizlemesi • Başlatmak için Ece bekleniyor
                  </div>
                )}
              </div>
            </div>

            {isMod && editingGameId === featuredGameId && (
              <div className="mt-5 border-t border-[#F8F5EE]/10 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#C8FF00]">
                    Canlı Sahne Ayarları
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingGameId(null)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#F8F5EE]/12 px-2.5 text-xs font-bold text-[#B8B4AC] hover:text-[#F8F5EE]"
                  >
                    <X className="h-3.5 w-3.5" /> Kapat
                  </button>
                </div>
                <GameSettingsPanel
                  gameId={featuredGameId}
                  allSettings={roomState.gameSettings}
                  onModAction={onModAction}
                />
              </div>
            )}
          </div>
        </SpotlightTiltCard>
      </section>

      {/* 3. ASİMETRİK BENTO OYUN DESTESİ (Sıradan 2x3 kutu düzeni & tekrar eden butonlar yok) */}
      <section aria-label="Diğer Parti Oyunları" className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-[#B8B4AC]">
            Sahne Destesi — İncelemek İçin Seç
          </h3>
          <span className="font-scoreboard text-[11px] font-bold text-[#9A958E]">
            {GAME_IDS.length} OYUN
          </span>
        </div>

        {/* Mobilde yatay akıcı deste, geniş ekranda asimetrik 6 sütunlu bento (ilk 2 geniş 3-col, son 3 kompakt 2-col) */}
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-6 md:overflow-visible md:pb-0">
          {deckGames.map((gid, idx) => {
            const g = GAME_CATALOG[gid];
            const theme = STAGE_GAME_THEME[gid];
            const isWideBento = idx < 2;

            return (
              <div
                key={gid}
                onMouseEnter={() => {
                  if (isMod) setFeaturedGameId(gid);
                }}
                className={`min-w-[260px] snap-start sm:min-w-[290px] md:min-w-0 ${
                  isWideBento ? 'md:col-span-3' : 'md:col-span-2'
                }`}
              >
                <SpotlightTiltCard
                  role="button"
                  tabIndex={0}
                  aria-label={`${g.title} oyununu ana sahneye al`}
                  spotlightColor={theme.accentSoft}
                  onClick={() => {
                    soundEngine.playPop();
                    setFeaturedGameId(gid);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundEngine.playPop();
                      setFeaturedGameId(gid);
                    }
                  }}
                  className="vip-surface group flex h-full cursor-pointer flex-col justify-between rounded-2xl p-4 text-left transition hover:border-[#F4C95D]/45 active:scale-[0.98]"
                >
                  {/* Üst ince vurgu çizgisi */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-4 top-0 h-[2px] rounded-full opacity-75 transition-opacity group-hover:opacity-100"
                    style={{ backgroundColor: theme.accent }}
                  />

                  <div className="relative z-10">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105"
                        style={{
                          borderColor: `${theme.accent}40`,
                          backgroundColor: theme.accentSoft,
                          color: theme.accent,
                        }}
                      >
                        <GameIcon gameId={gid} className="h-5 w-5" />
                      </div>
                      <span className="font-scoreboard text-[11px] font-bold text-[#9A958E]">
                        Min {g.minPlayers}
                      </span>
                    </div>

                    <h4 className="font-display mt-3.5 text-lg font-extrabold text-[#F8F5EE] group-hover:text-[#F4C95D]">
                      {g.title}
                    </h4>
                    <p className="mt-0.5 text-xs font-semibold" style={{ color: theme.accent }}>
                      {g.subtitle}
                    </p>
                    {isWideBento && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#B8B4AC]">
                        {g.description}
                      </p>
                    )}
                  </div>

                  <div className="relative z-10 mt-4 flex items-center justify-between border-t border-[#F8F5EE]/8 pt-3 text-[11px] font-semibold text-[#9A958E]">
                    <span className="truncate pr-2">{theme.formatLabel}</span>
                    <span className="shrink-0 font-bold text-[#F4C95D] opacity-80 transition group-hover:opacity-100">
                      Sahneye Al →
                    </span>
                  </div>
                </SpotlightTiltCard>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
