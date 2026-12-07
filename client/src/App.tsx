import { useState } from 'react';
import { Ban } from 'lucide-react';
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
    serverNow,
    joinRoom,
    returnFromAfk,
    sendGameAction,
    loginModerator,
    logoutModerator,
    startGame,
    sendModAction,
  } = useGameClient();

  const [modModalOpen, setModModalOpen] = useState(false);
  const [modDrawerOpen, setModDrawerOpen] = useState(false);
  const [dismissedCelebrationAt, setDismissedCelebrationAt] = useState<number | null>(null);

  const isMod = Boolean(roomState?.mod?.authenticated);
  const isJoined = Boolean(roomState?.me && !roomState.me.isWaitingApproval);

  const activeCelebrationAt =
    roomState?.celebrationTriggeredAt &&
    roomState.celebrationTriggeredAt !== dismissedCelebrationAt
      ? roomState.celebrationTriggeredAt
      : null;

  if (bannedReason) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[#08080A] p-6 text-center">
        <AuroraStage />
        <div className="vip-stage-card relative z-10 max-w-md rounded-2xl border-[#FF2E54]/45 p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-[#FF2E54]/40 bg-[#FF2E54]/15 text-[#FF2E54]">
            <Ban className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#F8F5EE]">Erişim Engellendi</h1>
          <p className="mt-2 text-sm text-[#B8B4AC]">{bannedReason}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-[#08080A] text-[#F8F5EE]">
      <AuroraStage />

      <TopBar
        roomState={roomState}
        connected={connected}
        serverNow={serverNow}
        onOpenModLogin={() => setModModalOpen(true)}
        onToggleModDrawer={() => setModDrawerOpen((v) => !v)}
        modDrawerOpen={modDrawerOpen}
        onModAction={sendModAction}
      />

      {roomState && isMod && (
        <ModeratorDrawer
          open={modDrawerOpen}
          roomState={roomState}
          onClose={() => setModDrawerOpen(false)}
          onStartGame={startGame}
          onModAction={sendModAction}
          onLogout={logoutModerator}
        />
      )}

      {/* Bildirim Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 w-[92%] max-w-md -translate-x-1/2">
          <div
            className={`rounded-xl border px-4 py-3 text-center text-xs font-bold shadow-2xl backdrop-blur-xl sm:text-sm ${
              toast.type === 'error'
                ? 'border-[#FF2E54]/60 bg-[#1B0B10]/95 text-[#FF9CAE]'
                : toast.type === 'warning'
                  ? 'border-[#F4C95D]/60 bg-[#1C1609]/95 text-[#F4C95D]'
                  : toast.type === 'success'
                    ? 'border-[#22E58B]/55 bg-[#091A13]/95 text-[#22E58B]'
                    : 'border-[#C8FF00]/45 bg-[#12160A]/95 text-[#F8F5EE]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-5 sm:py-6">
        {!isJoined ? (
          <JoinScreen
            roomState={roomState}
            connected={connected}
            onJoin={joinRoom}
            onOpenModLogin={() => setModModalOpen(true)}
          />
        ) : (
          roomState && (
            <>
              {/* Güvenli Mod Ön-Onay Kartları */}
              {isMod && roomState.mod && (
                <ModPendingQueue items={roomState.mod.pendingQueue} onModAction={sendModAction} />
              )}

              {/* AFK / İzleyici Geri Dönüş Çubuğu */}
              {roomState.me?.isAfk && <AfkBanner onReturn={returnFromAfk} />}

              <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
                {/* Ana Sahne Alanı */}
                <section className="min-w-0 lg:col-span-8">
                  {roomState.roomPhase === 'safe-waiting' && (
                    <SafeWaitingScreen notice={roomState.panicNotice} />
                  )}

                  {roomState.roomPhase === 'lobby' && (
                    <LobbyView
                      roomState={roomState}
                      onStartGame={startGame}
                      onModAction={sendModAction}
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
                          serverNow={serverNow}
                          isPaused={roomState.isPaused}
                          isAfk={Boolean(roomState.me?.isAfk)}
                          onAction={sendGameAction}
                        />
                      )}
                      {roomState.activeGame.gameId === 'common-mind' && (
                        <CommonMindView
                          state={roomState.activeGame}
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
                          isMod={isMod}
                          onAction={sendGameAction}
                          onModAction={sendModAction}
                        />
                      )}
                    </div>
                  )}
                </section>

                {/* Podyum & Canlı Sıralama Sütunu */}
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
        onLogin={loginModerator}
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
  );
}

export default App;
