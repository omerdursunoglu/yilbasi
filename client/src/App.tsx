import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Ban, PauseCircle, WifiOff } from 'lucide-react';
import type { GameId } from '@yilbasi/shared';
import { useGameClient } from './hooks/useGameClient.js';
import { AuroraStage } from './components/ui/AuroraStage.js';
import { TopBar } from './components/TopBar.js';
import { JoinScreen } from './components/JoinScreen.js';
import { ModLoginModal } from './components/ModLoginModal.js';
import { ModeratorDrawer } from './components/ModeratorDrawer.js';
import { ModPendingQueue } from './components/ModPendingQueue.js';
import { LeaderboardPanel } from './components/LeaderboardPanel.js';
import { CelebrationOverlay } from './components/CelebrationOverlay.js';
import { SafeWaitingScreen } from './components/SafeWaitingScreen.js';
import { AfkBanner } from './components/AfkBanner.js';
import { LobbyView } from './components/LobbyView.js';
import { PodiumView } from './components/PodiumView.js';
import { ManifestArenaView } from './components/games/ManifestArenaView.js';
import { WhoManifestedView } from './components/games/WhoManifestedView.js';
import { CommonMindView } from './components/games/CommonMindView.js';
import { EmojiCipherView } from './components/games/EmojiCipherView.js';
import { WhoAmongUsView } from './components/games/WhoAmongUsView.js';
import { MidnightPanicView } from './components/games/MidnightPanicView.js';
import { ModStepBar } from './components/games/ModStepBar.js';

export function App() {
  const {
    roomState,
    connected,
    bannedReason,
    toast,
    savedSession,
    serverNow,
    joinRoom,
    resumeSavedSession,
    discardSavedSession,
    leaveRoom,
    markStageEntered,
    returnFromAfk,
    sendGameAction,
    loginModerator,
    logoutModerator,
    startGame,
    sendModAction,
  } = useGameClient();

  const [stageEntered, setStageEntered] = useState(false);
  const [modModalOpen, setModModalOpen] = useState(false);
  const [modDrawerOpen, setModDrawerOpen] = useState(false);
  const [cameraSafeMode, setCameraSafeMode] = useState(false);
  const [featuredGameId, setFeaturedGameId] = useState<GameId>('manifest-arena');
  const [dismissedCelebrationAt, setDismissedCelebrationAt] = useState<number | null>(null);

  const isMod = Boolean(roomState?.mod?.authenticated);
  const isWaitingApproval = Boolean(roomState?.me?.isWaitingApproval);
  const isJoined = Boolean(roomState?.me && !isWaitingApproval);
  const canAccessStage = stageEntered && (isJoined || isMod);

  const prevWaitingRef = useRef(false);
  useEffect(() => {
    if (prevWaitingRef.current && isJoined) {
      setStageEntered(true);
    }
    prevWaitingRef.current = isWaitingApproval;
  }, [isWaitingApproval, isJoined]);

  const handleOpenModEntry = () => {
    if (isMod && !stageEntered) {
      markStageEntered();
      setStageEntered(true);
      return;
    }
    setModModalOpen(true);
  };

  const handleJoinRoom = async (input: {
    nickname: string;
    honeypot: string;
    formOpenedAt: number;
  }) => {
    const res = await joinRoom(input);
    if (res.ok && !res.waitingApproval) {
      setStageEntered(true);
    }
    return res;
  };

  const handleResumeSavedSession = async () => {
    const res = await resumeSavedSession();
    if (res.ok) {
      setStageEntered(true);
    }
    return res;
  };

  const handleLoginModerator = async (pin: string) => {
    const res = await loginModerator(pin);
    if (res.ok) {
      setStageEntered(true);
    }
    return res;
  };

  const handleLogoutModerator = async () => {
    await logoutModerator();
    setModDrawerOpen(false);
    if (!isJoined) {
      setStageEntered(false);
    }
  };

  const handleLeaveRoom = async () => {
    await leaveRoom();
    setModDrawerOpen(false);
    setStageEntered(false);
  };

  const activeCelebrationAt =
    roomState?.celebrationTriggeredAt &&
    roomState.celebrationTriggeredAt !== dismissedCelebrationAt
      ? roomState.celebrationTriggeredAt
      : null;

  if (bannedReason) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[#FCE9F2] p-6 text-center">
          <AuroraStage />
          <div className="pink-stage-card relative z-10 max-w-md rounded-3xl border-[#C81E3D]/35 p-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCE8EC] text-[#C81E3D]">
              <Ban className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#240B18]">
              Erişim Engellendi
            </h1>
            <p className="mt-2 text-sm font-semibold text-[#5F2F48]">{bannedReason}</p>
          </div>
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-dvh w-full flex-col overflow-x-clip bg-[#FCE9F2] text-[#240B18]">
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
          onOpenModLogin={handleOpenModEntry}
          onToggleModDrawer={() => setModDrawerOpen((v) => !v)}
          modDrawerOpen={modDrawerOpen}
          cameraSafeMode={cameraSafeMode}
          onToggleCameraSafeMode={() => setCameraSafeMode((v) => !v)}
          onModAction={sendModAction}
        />

        {roomState && canAccessStage && isMod && (
          <ModeratorDrawer
            open={modDrawerOpen}
            roomState={roomState}
            selectedGame={featuredGameId}
            onSelectGame={setFeaturedGameId}
            onClose={() => setModDrawerOpen(false)}
            onStartGame={startGame}
            onModAction={sendModAction}
            onLogout={handleLogoutModerator}
          />
        )}

        {/* Bildirim Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-4 left-1/2 z-50 w-[92%] max-w-md -translate-x-1/2"
          >
            <div
              className={`rounded-2xl border px-4 py-3 text-center text-xs font-extrabold shadow-xl backdrop-blur-xl sm:text-sm ${
                toast.type === 'error'
                  ? 'border-[#C81E3D]/40 bg-[#FFF0F3]/96 text-[#9F1239]'
                  : toast.type === 'warning'
                    ? 'border-[#B45309]/40 bg-[#FFF8EB]/96 text-[#78350F]'
                    : toast.type === 'success'
                      ? 'border-[#0C7A4D]/40 bg-[#E6FAF1]/96 text-[#06472C]'
                      : 'border-[#C91868]/35 bg-[#FFF9FC]/96 text-[#240B18]'
              }`}
            >
              {toast.text}
            </div>
          </div>
        )}

        <main
          id="main-content"
          className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-5 sm:py-6"
        >
          {canAccessStage && !connected && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-center gap-2 rounded-2xl border border-[#C81E3D]/40 bg-[#FFF0F3] px-4 py-3 text-xs font-extrabold text-[#9F1239] sm:text-sm"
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
              onJoin={handleJoinRoom}
              onResumeSession={handleResumeSavedSession}
              onDiscardSavedSession={discardSavedSession}
              onOpenModLogin={handleOpenModEntry}
            />
          ) : (
            roomState && (
              <>
                {isMod && !isJoined && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C91868]/25 bg-[#FFF9FC] px-4 py-2.5 text-xs">
                    <span className="font-bold text-[#5F2F48]">
                      Yalnızca <strong className="text-[#C91868]">Yayıncı Kontrolü</strong> modundasın. Oyuncu olarak da katılmak istersen çıkış yapıp rumuz alabilirsin.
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

                <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
                  <section className="min-w-0 lg:col-span-8">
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
                            className="flex items-center justify-center gap-2 rounded-2xl border border-[#C91868]/40 bg-[#FFF0F6] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-[#9F1254] sm:text-sm"
                          >
                            <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Yayın Duraklatıldı — Ece devam ettirdiğinde açılacak</span>
                          </div>
                        )}

                        {roomState.activeGame.gameId === 'manifest-arena' && (
                          <ManifestArenaView
                            state={roomState.activeGame}
                            serverNow={serverNow}
                            isPaused={roomState.isPaused}
                            isAfk={Boolean(roomState.me?.isAfk)}
                            onAction={sendGameAction}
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
                      </div>
                    )}
                  </section>

                  <div className="min-w-0 lg:col-span-4">
                    <LeaderboardPanel roomState={roomState} />
                  </div>
                </div>
              </>
            )
          )}
        </main>

        <ModLoginModal
          open={modModalOpen}
          onClose={() => setModModalOpen(false)}
          onLogin={handleLoginModerator}
        />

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
      </div>
    </MotionConfig>
  );
}

export default App;
