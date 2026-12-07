import { useState } from 'react';
import { Check, Copy, LogOut, Play, SlidersHorizontal, X } from 'lucide-react';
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
  return sec === 0 ? 'Süresiz' : `${sec} sn`;
}

function summarizeGameSettings(gameId: GameId, rawAll?: AllGameSettings): string {
  const all = mergeWithDefaultGameSettings(rawAll);
  switch (gameId) {
    case 'manifest-arena': {
      const s = all['manifest-arena'];
      return `${s.rounds} soru • ${formatSec(s.questionDurationSec)}`;
    }
    case 'who-manifested': {
      const s = all['who-manifested'];
      return `Yazma ${formatSec(s.collectDurationSec)} • Tahmin ${formatSec(s.guessDurationSec)}`;
    }
    case 'common-mind': {
      const s = all['common-mind'];
      return `${s.rounds} tur • ${formatSec(s.answeringDurationSec)}`;
    }
    case 'emoji-cipher': {
      const s = all['emoji-cipher'];
      return `${s.rounds} tur • Tahmin ${formatSec(s.guessDurationSec)}`;
    }
    case 'who-among-us': {
      const s = all['who-among-us'];
      return `${s.rounds} soru • ${formatSec(s.votingDurationSec)}`;
    }
    case 'midnight-panic': {
      const s = all['midnight-panic'];
      return `${s.rounds} tur • ${s.initialTurnSec} sn`;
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
  const safeGameSettings = mergeWithDefaultGameSettings(roomState.gameSettings);

  const visiblePlayers = showAllPlayers ? roomState.players : roomState.players.slice(0, 12);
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
    setTimeout(() => setCopyStatus('idle'), 2400);
  };

  return (
    <div className="stage-surface rounded-[28px] p-5 sm:p-7">
      {/* Üst Karşılama & Hızlı Aksiyonlar */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-5">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-3xl">
            {roomState.me?.nickname
              ? `Hoş geldin, ${roomState.me.nickname}`
              : 'Yayıncı Sahne Lobisi'}
          </h1>
          <p className="mt-1 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
            {isMod
              ? 'Oyunu seç ve tek dokunuşla sahneyi başlat.'
              : 'Ece sıradaki oyunu başlatmak üzere.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-extrabold transition active:scale-95 ${
              copyStatus === 'copied'
                ? 'bg-[#DDF6EB] text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                : copyStatus === 'failed'
                  ? 'bg-[#FFF0F3] text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]'
                  : 'bg-[#FDF2F7] text-[#240B18] hover:bg-[#FCE2EE] hover:text-[#C91868] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C] dark:hover:text-[#FF6BB0]'
            }`}
          >
            {copyStatus === 'copied' ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {copyStatus === 'copied'
                ? 'Kopyalandı'
                : copyStatus === 'failed'
                  ? 'Kopyalanamadı'
                  : 'Davet Linki'}
            </span>
          </button>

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

      {/* 6 Oyun Seçici */}
      <div role="tablist" aria-label="Parti oyunları" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {GAME_IDS.map((gid) => {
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
              className={`flex min-h-[54px] items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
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
              <span className="min-w-0">
                <span className="block truncate text-xs font-extrabold sm:text-sm">
                  {g.title}
                </span>
                <span
                  className={`block truncate text-[11px] font-bold ${
                    active ? 'text-white/80' : 'text-[#7D4B65] dark:text-[#B488A0]'
                  }`}
                >
                  {theme.formatLabel}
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
              <h2 className="font-display text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl">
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

      {/* Odadaki Oyuncular */}
      <div className="mt-6 border-t border-[#C91868]/10 pt-5 dark:border-[#FF6BB0]/15">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
            Sahnede ({roomState.players.length})
          </h3>
        </div>

        <div className="flex flex-wrap gap-2">
          {visiblePlayers.map((p) => {
            const isMe = p.id === roomState.me?.playerId;
            return (
              <div
                key={p.id}
                className={`inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs transition ${
                  isMe
                    ? 'bg-[#FCE2EE] dark:bg-[#471F36]'
                    : 'bg-[#FDF2F7] dark:bg-[#2B1422]'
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
                <span className="font-extrabold text-[#240B18] dark:text-[#FCEEF5]">{p.nickname}</span>
                {isMe && (
                  <span className="text-[11px] font-bold text-[#C91868] dark:text-[#FF6BB0]">
                    (Sen)
                  </span>
                )}
                {p.isAfk && !isMe && (
                  <span className="text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">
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
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#FCE6F0] px-3.5 text-xs font-extrabold text-[#C91868] hover:bg-[#FAD6E7] dark:bg-[#3B1A2D] dark:text-[#FF6BB0] dark:hover:bg-[#4A2038]"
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
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#FDF2F7] px-3.5 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]"
            >
              Daralt
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
