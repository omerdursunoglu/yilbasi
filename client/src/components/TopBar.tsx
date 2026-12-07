import { Crown, Lock, ShieldCheck, Sparkles, Users, Wifi, WifiOff } from 'lucide-react';
import { getCountdownBreakdown, type RoomPublicState } from '@yilbasi/shared';

interface TopBarProps {
  roomState: RoomPublicState | null;
  connected: boolean;
  serverNow: number;
  onOpenModLogin: () => void;
  onToggleModDrawer: () => void;
  modDrawerOpen: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function TopBar({
  roomState,
  connected,
  serverNow,
  onOpenModLogin,
  onToggleModDrawer,
  modDrawerOpen,
}: TopBarProps) {
  const targetMs = roomState?.countdownTargetMs ?? Date.parse('2027-01-01T00:00:00+03:00');
  const cd = getCountdownBreakdown(serverNow, targetMs);
  const isMod = Boolean(roomState?.mod?.authenticated);
  const pendingCount = (roomState?.mod?.pendingQueue.length ?? 0) + (roomState?.mod?.waitingQueue.length ?? 0);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#0B0716]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        {/* Marka + Bağlantı */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF2E93] to-[#9D4EDD] shadow-lg shadow-[#FF2E93]/25">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display truncate text-sm font-bold tracking-tight text-white sm:text-base">
                2027 &amp; Manifest
              </span>
              {roomState?.roomLocked && (
                <span
                  title="Oda Kilitli"
                  className="inline-flex items-center rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
                >
                  <Lock className="mr-0.5 h-3 w-3" /> Kilitli
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-purple-200/75">
              <span className="inline-flex items-center gap-1">
                {connected ? (
                  <>
                    <Wifi className="h-3 w-3 text-[#06D6A0]" />
                    <span className="text-[#06D6A0]">Canlı</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3 text-rose-400" />
                    <span className="text-rose-400">Bağlanıyor</span>
                  </>
                )}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" />
                {roomState?.players.length ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* Senkronize 2027 Geri Sayımı */}
        <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#FFD166]/30 bg-[#1B1033] px-2.5 py-1.5 sm:px-3.5">
          {cd.isNewYear ? (
            <span className="font-display text-xs font-extrabold tracking-wide text-[#FFD166] sm:text-sm">
              🎉 HOŞ GELDİN 2027!
            </span>
          ) : (
            <div className="flex items-center gap-1.5 text-center">
              <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-purple-200/70 md:inline">
                2027&apos;ye
              </span>
              <span className="font-display text-xs font-bold tabular-nums text-[#FFD166] sm:text-sm">
                {cd.days > 0 ? `${cd.days}g ` : ''}
                {pad2(cd.hours)}:{pad2(cd.minutes)}:{pad2(cd.seconds)}
              </span>
            </div>
          )}
        </div>

        {/* Moderatör Kontrolleri */}
        <div className="flex shrink-0 items-center gap-2">
          {isMod && (
            <button
              type="button"
              onClick={onToggleModDrawer}
              className={`relative inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition sm:text-sm ${
                modDrawerOpen
                  ? 'bg-[#FF2E93] text-white shadow-lg shadow-[#FF2E93]/30'
                  : 'border border-[#FFD166]/40 bg-[#241342] text-[#FFD166] hover:bg-[#2F1955]'
              }`}
            >
              <Crown className="h-4 w-4" />
              <span className="hidden sm:inline">Ece Paneli</span>
              <span className="sm:hidden">Panel</span>
              {pendingCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-extrabold text-white">
                  {pendingCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
