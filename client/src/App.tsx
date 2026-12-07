import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Ban, PauseCircle, RefreshCw, Users, WifiOff } from 'lucide-react';
import { DEFAULT_TIKTOK_LIVE_URL, type GameId } from '@yilbasi/shared';
import { useGameClient } from './hooks/useGameClient.js';
import { useFullscreen } from './hooks/useFullscreen.js';
import { useTheme } from './hooks/useTheme.js';
import { useVoiceChat } from './hooks/useVoiceChat.js';
import { AuroraStage } from './components/ui/AuroraStage.js';
import { TopBar } from './components/TopBar.js';
import { TikTokLiveFloat } from './components/TikTokLiveFloat.js';
import { FloatingCommsDock } from './components/FloatingCommsDock.js';
import { JoinScreen } from './components/JoinScreen.js';
import { ModeratorDrawer } from './components/ModeratorDrawer.js';
import { ModPendingQueue } from './components/ModPendingQueue.js';
import { CelebrationOverlay } from './components/CelebrationOverlay.js';
import { SafeWaitingScreen } from './components/SafeWaitingScreen.js';
import { AfkBanner } from './components/AfkBanner.js';
import { LobbyView } from './components/LobbyView.js';
import { PodiumView } from './components/PodiumView.js';
import { ManifestArenaView } from './components/games/ManifestArenaView.js';
import { ManifestQuizView } from './components/games/ManifestQuizView.js';
import { WhoManifestedView } from './components/games/WhoManifestedView.js';
import { CommonMindView } from './components/games/CommonMindView.js';
import { EmojiCipherView } from './components/games/EmojiCipherView.js';
import { WhoAmongUsView } from './components/games/WhoAmongUsView.js';
import { MidnightPanicView } from './components/games/MidnightPanicView.js';
import { SilentAgentView } from './components/games/SilentAgentView.js';
import { BluffMasterView } from './components/games/BluffMasterView.js';
import { ChaosDuelView } from './components/games/ChaosDuelView.js';
import { ShareOrStealView } from './components/games/ShareOrStealView.js';
import { CursedGiftsView } from './components/games/CursedGiftsView.js';
import { BlindRankingView } from './components/games/BlindRankingView.js';
import { ClosestShotView } from './components/games/ClosestShotView.js';
import { WavelengthView } from './components/games/WavelengthView.js';
import { CatchLyricsView } from './components/games/CatchLyricsView.js';
import { PixelDrawView } from './components/games/PixelDrawView.js';
import { ModStepBar } from './components/games/ModStepBar.js';

export function App() {
  const {
    roomState,
    connected,
    hasConnectedOnce,
    socket,
    banState,
    toast,
    savedSession,
    savedProfile,
    hasEnteredStage,
    autoReconnecting,
    serverNow,
    chatMessages,
    unreadChatCount,
    chatOpen,
    setChatOpen,
    sendChatMessage,
    joinRoom,
    resumeSavedSession,
    discardSavedSession,
    startAsNewUser,
    leaveRoom,
    markStageEntered,
    returnFromAfk,
    sendGameAction,
    logoutModerator,
    startGame,
    sendModAction,
    retryFromBan,
    showToast,
  } = useGameClient();

  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const { isDark, toggleTheme } = useTheme();
  const [modDrawerOpen, setModDrawerOpen] = useState(false);
  const [cameraSafeMode, setCameraSafeMode] = useState(false);
  const [featuredGameId, setFeaturedGameId] = useState<GameId>('manifest-arena');
  const [dismissedCelebrationAt, setDismissedCelebrationAt] = useState<number | null>(null);
  const [liveStreamOpen, setLiveStreamOpen] = useState(false);

  const isMod = Boolean(roomState?.mod?.authenticated);
  const isWaitingApproval = Boolean(roomState?.me?.isWaitingApproval);
  const isJoined = Boolean(roomState?.me && !isWaitingApproval);
  const canAccessStage = hasEnteredStage && (isMod || (isJoined && Boolean(roomState?.roomActive)));

  useEffect(() => {
    if (!isMod || hasEnteredStage) return;
    try {
      const hasSessionModToken = Boolean(sessionStorage.getItem('yilbasi2027_mod_token'));
      if (hasSessionModToken) {
        markStageEntered();
      }
    } catch {
      // sessionStorage erişilemiyorsa otomatik giriş yapma
    }
  }, [isMod, hasEnteredStage, markStageEntered]);

  const voice = useVoiceChat({
    socket,
    connected,
    canAccessStage,
    onToast: showToast,
  });

  const prevWaitingRef = useRef(false);
  useEffect(() => {
    if (prevWaitingRef.current && isJoined) {
      markStageEntered();
    }
    prevWaitingRef.current = isWaitingApproval;
  }, [isWaitingApproval, isJoined, markStageEntered]);

  const handleJoinRoom = async (input: {
    nickname: string;
    entryPin?: string;
    avatarId?: string;
    honeypot: string;
    formOpenedAt: number;
  }) => {
    return joinRoom(input);
  };

  const handleResumeSavedSession = async () => {
    return resumeSavedSession();
  };

  const handleLogoutModerator = async () => {
    setModDrawerOpen(false);
    await logoutModerator();
  };

  const handleLeaveRoom = async () => {
    setModDrawerOpen(false);
    if (isMod) {
      await logoutModerator();
    } else {
      await leaveRoom(true);
    }
  };

  const activeCelebrationAt =
    roomState?.celebrationTriggeredAt &&
    roomState.celebrationTriggeredAt !== dismissedCelebrationAt
      ? roomState.celebrationTriggeredAt
      : null;

  const banRemainingSec =
    banState?.expiresAt != null
      ? Math.max(0, Math.ceil((banState.expiresAt - serverNow) / 1000))
      : null;

  useEffect(() => {
    if (banState?.expiresAt != null && banRemainingSec === 0) {
      retryFromBan();
    }
  }, [banState?.expiresAt, banRemainingSec, retryFromBan]);

  if (banState) {
    const mins = banRemainingSec !== null ? Math.floor(banRemainingSec / 60) : 0;
    const secs = banRemainingSec !== null ? banRemainingSec % 60 : 0;
    return (
      <MotionConfig reducedMotion="user">
        <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[#FBEAF2] p-6 text-center dark:bg-[#13070F]">
          <AuroraStage />
          <div className="stage-surface relative z-10 w-full max-w-md rounded-[28px] p-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0F3] text-[#C81E3D] dark:bg-[#43121E] dark:text-[#FDA4AF]">
              <Ban className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
              Erişim Engellendi
            </h1>
            <p className="mt-2 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              {banState.reason}
            </p>

            {banRemainingSec !== null && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3.5 py-2 text-xs font-extrabold text-[#5F2F48] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#DAB5C9]">
                <span>Kalan süre:</span>
                <span className="font-scoreboard text-sm text-[#C91868] dark:text-[#FF6BB0]">
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </span>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => retryFromBan()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#C91868] px-4 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#AD1258]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Tekrar Dene / Bağlantıyı Yenile</span>
              </button>
            </div>
          </div>
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-dvh w-full flex-col overflow-x-clip bg-[#FBEAF2] text-[#240B18] dark:bg-[#13070F] dark:text-[#FCEEF5]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-[#C91868] focus:px-4 focus:py-2.5 focus:text-xs focus:font-extrabold focus:text-white"
        >
          Ana Sahneye Geç
        </a>

        <AuroraStage />

        <TopBar
          roomState={roomState}
          connected={connected}
          showModControls={canAccessStage && isMod}
          onToggleModDrawer={() => setModDrawerOpen((v) => !v)}
          modDrawerOpen={modDrawerOpen}
          cameraSafeMode={cameraSafeMode}
          onToggleCameraSafeMode={() => setCameraSafeMode((v) => !v)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          liveStreamOpen={liveStreamOpen}
          onToggleLiveStream={() => setLiveStreamOpen((v) => !v)}
          showSwitchUser={canAccessStage && !isMod && isJoined}
          onSwitchUser={() => void handleLeaveRoom()}
          onModAction={sendModAction}
        />

        {roomState && canAccessStage && isMod && (
          <ModeratorDrawer
            open={modDrawerOpen}
            roomState={roomState}
            serverNow={serverNow}
            selectedGame={featuredGameId}
            onSelectGame={setFeaturedGameId}
            onClose={() => setModDrawerOpen(false)}
            onStartGame={startGame}
            onModAction={sendModAction}
            onLogout={handleLogoutModerator}
          />
        )}

        <main
          id="main-content"
          className={`relative z-10 mx-auto w-full max-w-6xl flex-1 ${
            isFullscreen
              ? 'px-2 pt-2 pb-20 sm:px-5 sm:pt-4 sm:pb-24'
              : canAccessStage
                ? 'px-3 pt-4 pb-20 sm:px-5 sm:py-6 sm:pb-24'
                : 'px-3 py-2 sm:px-5 sm:py-4'
          }`}
        >
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none sticky top-[4.25rem] z-40 mx-auto mb-3 w-full max-w-md sm:top-20"
            >
              <div
                className={`break-words rounded-2xl px-4 py-2.5 text-center text-xs font-extrabold leading-snug shadow-lg backdrop-blur-xl sm:text-sm ${
                  toast.type === 'error'
                    ? 'bg-[#FFF0F3]/96 text-[#9F1239] dark:bg-[#43121E]/96 dark:text-[#FDA4AF]'
                    : toast.type === 'warning'
                      ? 'bg-[#FFF8EB]/96 text-[#78350F] dark:bg-[#3B2609]/96 dark:text-[#FCD34D]'
                      : toast.type === 'success'
                        ? 'bg-[#E6FAF1]/96 text-[#06472C] dark:bg-[#0D3826]/96 dark:text-[#6EE7B7]'
                        : 'bg-white/96 text-[#240B18] dark:bg-[#200E19]/96 dark:text-[#FCEEF5]'
                }`}
              >
                {toast.text}
              </div>
            </div>
          )}
          {canAccessStage && hasConnectedOnce && !connected && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-center gap-2 rounded-2xl bg-[#FFF0F3] px-4 py-3 text-xs font-extrabold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF] sm:text-sm"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sunucu bağlantısı koptu, yeniden bağlanılıyor...</span>
            </div>
          )}

          {!canAccessStage ? (
            <JoinScreen
              roomState={roomState}
              connected={connected}
              savedSession={savedSession}
              savedProfile={savedProfile}
              autoReconnecting={autoReconnecting}
              onJoin={handleJoinRoom}
              onResumeSession={handleResumeSavedSession}
              onDiscardSavedSession={discardSavedSession}
              onStartAsNewUser={startAsNewUser}
            />
          ) : (
            roomState && (
              <>
                {isMod && !isJoined && (
                  <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl bg-white/80 px-4 py-2.5 text-xs dark:bg-[#200E19]/88 dark:ring-1 dark:ring-[#FFB6D9]/10">
                    <span className="font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
                      Yalnızca <strong className="text-[#C91868] dark:text-[#FF6BB0]">Yayıncı Kontrolü</strong> modundasın. Oyuncu olarak da katılmak istersen çıkış yapıp adınla katılabilirsin.
                    </span>
                  </div>
                )}

                {isMod && roomState.mod && (
                  <ModPendingQueue
                    items={roomState.mod.pendingQueue}
                    cameraSafeMode={cameraSafeMode}
                    onDisableCameraSafe={() => setCameraSafeMode(false)}
                    onModAction={sendModAction}
                  />
                )}

                {roomState.me?.isAfk && <AfkBanner onReturn={returnFromAfk} />}

                {isMod && (roomState.mod?.testSeatCount ?? 0) > 0 && (
                  <div className="mx-auto mb-3 flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0C7A4D]/25 bg-[#ECFDF5] px-3.5 py-2.5 dark:border-[#34D399]/25 dark:bg-[#0B291E]">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#065F46] dark:text-[#6EE7B7]">
                      <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Botsuz Test (Koltuk Seç):</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {roomState.players
                        .filter((p) => p.isTestSeat || p.isModeratorPlayer)
                        .map((seat) => {
                          const isActiveSeat = roomState.me?.playerId === seat.id;
                          return (
                            <button
                              key={seat.id}
                              type="button"
                              onClick={() => void sendModAction({ kind: 'switch-test-seat', playerId: seat.id })}
                              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold transition ${
                                isActiveSeat
                                  ? 'bg-[#0C7A4D] text-white shadow-sm ring-2 ring-[#34D399]/50'
                                  : 'bg-white text-[#064E3B] hover:bg-[#D1FAE5] dark:bg-[#133A2C] dark:text-[#D1FAE5] dark:hover:bg-[#1A4D3A]'
                              }`}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: seat.avatarColor }}
                              />
                              <span>{seat.nickname}</span>
                              {isActiveSeat && <span className="text-[10px] opacity-90">(Aktif)</span>}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                <section className="mx-auto w-full max-w-4xl min-w-0">
                    {roomState.roomPhase === 'safe-waiting' && (
                      <SafeWaitingScreen
                        notice={roomState.panicNotice}
                        isMod={isMod}
                        onModAction={sendModAction}
                      />
                    )}

                    {roomState.roomPhase === 'lobby' && (
                      <LobbyView
                        roomState={roomState}
                        featuredGameId={featuredGameId}
                        onSelectFeaturedGame={setFeaturedGameId}
                        onStartGame={startGame}
                        onModAction={sendModAction}
                        onLeaveRoom={handleLeaveRoom}
                      />
                    )}

                    {roomState.roomPhase === 'podium' && roomState.podium && (
                      <PodiumView
                        podium={roomState.podium}
                        myPlayerId={roomState.me?.playerId ?? null}
                        bestN={roomState.bestN}
                        isMod={isMod}
                        onModAction={sendModAction}
                      />
                    )}

                    {roomState.roomPhase === 'in-game' && roomState.activeGame && (
                      <div className="space-y-4">
                        {isMod && (
                          <ModStepBar
                            game={roomState.activeGame}
                            isPaused={roomState.isPaused}
                            onModAction={sendModAction}
                          />
                        )}

                        {roomState.isPaused && (
                          <div
                            role="status"
                            className="flex items-center justify-center gap-2 rounded-2xl bg-[#FFF0F6] px-4 py-3 text-xs font-extrabold text-[#9F1254] dark:bg-[#3B1A2D] dark:text-[#FF8CC2] sm:text-sm"
                          >
                            <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Oyun Duraklatıldı — Kısa süre içinde devam edecek</span>
                          </div>
                        )}

                        <div key={roomState.me?.playerId ?? 'anon'}>
                        {roomState.activeGame.gameId === 'manifest-arena' && (
                          <ManifestArenaView
                            state={roomState.activeGame}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'manifest-quiz' && (
                          <ManifestQuizView
                            state={roomState.activeGame}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            isMod={isMod}
                            onAction={sendGameAction}
                            onModAction={sendModAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'who-manifested' && (
                          <WhoManifestedView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'common-mind' && (
                          <CommonMindView
                            state={roomState.activeGame}
                            myNickname={roomState.me?.nickname ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            isMod={isMod}
                            onAction={sendGameAction}
                            onModAction={sendModAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'emoji-cipher' && (
                          <EmojiCipherView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'who-among-us' && (
                          <WhoAmongUsView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'midnight-panic' && (
                          <MidnightPanicView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            isMod={isMod}
                            onAction={sendGameAction}
                            onModAction={sendModAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'silent-agent' && (
                          <SilentAgentView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'bluff-master' && (
                          <BluffMasterView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'chaos-duel' && (
                          <ChaosDuelView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'share-or-steal' && (
                          <ShareOrStealView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'cursed-gifts' && (
                          <CursedGiftsView
                            state={roomState.activeGame}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'blind-ranking' && (
                          <BlindRankingView
                            state={roomState.activeGame}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'closest-shot' && (
                          <ClosestShotView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'wavelength' && (
                          <WavelengthView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'catch-lyrics' && (
                          <CatchLyricsView
                            state={roomState.activeGame}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        {roomState.activeGame.gameId === 'pixel-draw' && (
                          <PixelDrawView
                            state={roomState.activeGame}
                            myPlayerId={roomState.me?.playerId ?? null}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
                          />
                        )}
                        </div>
                      </div>
                    )}
                  </section>
              </>
            )
          )}
        </main>

        <CelebrationOverlay
          triggeredAt={activeCelebrationAt}
          isMod={isMod}
          onDismissLocal={() => {
            if (roomState?.celebrationTriggeredAt) {
              setDismissedCelebrationAt(roomState.celebrationTriggeredAt);
            }
          }}
          onClearGlobal={() => {
            void sendModAction({ kind: 'clear-celebration' });
          }}
        />

        <TikTokLiveFloat
          open={liveStreamOpen}
          tiktokLiveUrl={roomState?.tiktokLiveUrl ?? DEFAULT_TIKTOK_LIVE_URL}
          onClose={() => setLiveStreamOpen(false)}
        />

        {canAccessStage && (
          <FloatingCommsDock
            myPlayerId={roomState?.me?.playerId ?? null}
            isMod={isMod}
            chatMessages={chatMessages}
            unreadChatCount={unreadChatCount}
            chatOpen={chatOpen}
            onSetChatOpen={setChatOpen}
            onSendChatMessage={sendChatMessage}
            onModAction={sendModAction}
            voicePeers={voice.voicePeers}
            inVoice={voice.inVoice}
            selfPeerId={voice.selfPeerId}
            isMuted={voice.isMuted}
            isListenOnly={voice.isListenOnly}
            isJoiningVoice={voice.isJoining}
            voiceError={voice.voiceError}
            remoteStreams={voice.remoteStreams}
            speakingMap={voice.speakingMap}
            localPeerMuteMap={voice.localPeerMuteMap}
            autoplayBlocked={voice.autoplayBlocked}
            onAutoplayBlocked={() => voice.setAutoplayBlocked(true)}
            onClearAutoplayBlocked={() => voice.setAutoplayBlocked(false)}
            peerTransportMap={voice.peerTransportMap}
            activeSpeaker={voice.activeSpeaker}
            floorWarning={voice.floorWarning}
            audioInputs={voice.audioInputs}
            audioOutputs={voice.audioOutputs}
            selectedInputId={voice.selectedInputId}
            selectedOutputId={voice.selectedOutputId}
            supportsOutputSelect={voice.supportsOutputSelect}
            audioRefreshSignal={voice.audioRefreshSignal}
            onJoinVoice={voice.joinVoice}
            onLeaveVoice={voice.leaveVoice}
            onToggleVoiceMute={voice.toggleMute}
            onStartTalking={voice.startTalking}
            onStopTalking={voice.stopTalking}
            onSwitchToMic={voice.switchToMic}
            onSelectInputDevice={voice.selectInputDevice}
            onSelectOutputDevice={voice.selectOutputDevice}
            onRefreshAudioPipeline={voice.refreshAudioPipeline}
            onToggleLocalPeerMute={voice.toggleLocalPeerMute}
            onKickVoicePeer={voice.kickVoicePeer}
            onClearVoiceError={voice.clearVoiceError}
          />
        )}
      </div>
    </MotionConfig>
  );
}

export default App;
