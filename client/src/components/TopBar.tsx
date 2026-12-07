import { Crown, Eye, EyeOff, Lock, PartyPopper, ShieldAlert, Volume2, VolumeX } from 'lucide-react';
import type { ModActionInput, RoomPublicState } from '@yilbasi/shared';
import { soundEngine, useSoundMute } from '../lib/soundEngine.js';

interface TopBarProps {
  roomState: RoomPublicState | null;
  connected: boolean;
  showModControls?: boolean;
  onOpenModLogin: () => void;
  onToggleModDrawer: () => void;
  modDrawerOpen: boolean;
  cameraSafeMode: boolean;
  onToggleCameraSafeMode: () => void;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

export function TopBar({
  roomState,
  connected,
  showModControls,
  onOpenModLogin,
  onToggleModDrawer,
  modDrawerOpen,
  cameraSafeMode,
  onToggleCameraSafeMode,
  onModAction,
}: TopBarProps) {
  const [muted, toggleMute] = useSoundMute();
  const isMod = showModControls ?? Boolean(roomState?.mod?.authenticated);
  const waitingCount = roomState?.mod?.waitingQueue?.length ?? 0;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#C91868]/15 bg-[#FFF9FC]/92 shadow-[0_8px_24px_-16px_rgba(168,36,98,0.22)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-2.5 py-2 sm:px-5 sm:py-2.5">
        {/* SOL: Site Logosu + Canlı Oyuncu Durumu */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex min-w-0 flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex min-w-0 items-center gap-1.5 font-display text-xs font-extrabold tracking-tight text-[#240B18] sm:text-base">
                <PartyPopper
                  className="h-4 w-4 shrink-0 text-[#C91868]"
                  aria-hidden="true"
                />
                <span className="truncate">
                  ECE&apos;nin <span className="text-[#C91868]">YILBAŞI PARTİSİ</span>
                </span>
              </span>
              {roomState?.roomLocked && (
                <span
                  title="Oda Kilitli"
                  className="inline-flex shrink-0 items-center rounded-md border border-[#C91868]/30 bg-[#FCE9F2] px-1 py-0.5 text-[9px] font-bold text-[#C91868]"
                >
                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold sm:text-[11px]">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  connected
                    ? 'bg-[#C5DF3A] ring-2 ring-[#5F7A04]/40'
                    : 'bg-[#C81E3D] animate-pulse'
                }`}
              />
              <span className={connected ? 'text-[#240B18]' : 'text-[#C81E3D]'}>
                {connected ? (
                  <>
                    <span className="font-scoreboard font-extrabold">
                      {roomState?.players.length ?? 0}
                    </span>{' '}
                    <span className="hidden text-[#5F2F48] sm:inline">Kişi Sahnede</span>
                    <span className="text-[#5F2F48] sm:hidden">Sahnede</span>
                  </>
                ) : (
                  'Bağlanıyor'
                )}
              </span>
            </div>
          </div>
        </div>

        {/* SAĞ: Ses Toggle + Yayıncı/Yönetim + Acil PANİK / TEMİZLE */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => toggleMute()}
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            aria-pressed={!muted}
            title={muted ? 'Sesi Aç' : 'Cihaz Sesini Kapat'}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition active:scale-95 ${
              muted
                ? 'border-[#C91868]/20 bg-[#FDF0F6] text-[#5F2F48] hover:text-[#240B18]'
                : 'border-[#9FB922] bg-[#C5DF3A] text-[#1A2603] shadow-xs hover:brightness-105'
            }`}
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {!isMod ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                onOpenModLogin();
              }}
              aria-label="Yayıncı Girişi"
              title="Yayıncı / Moderatör Girişi"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C91868]/25 bg-[#FFF9FC] px-2.5 text-xs font-extrabold text-[#C91868] transition hover:border-[#C91868] hover:bg-[#FCE9F2] active:scale-95 sm:px-3"
            >
              <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Yayıncı</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  onToggleCameraSafeMode();
                }}
                aria-label={cameraSafeMode ? 'Kamera Gizliliğini Kapat' : 'Kamera Gizliliğini Aç'}
                aria-pressed={cameraSafeMode}
                title="Kamera Modu: Onay bekleyen mesajları ekrandan gizle"
                className={`hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition active:scale-95 sm:flex ${
                  cameraSafeMode
                    ? 'border-[#0C7A4D] bg-[#D8F8EA] text-[#06472C]'
                    : 'border-[#C91868]/20 bg-[#FDF0F6] text-[#5F2F48] hover:text-[#240B18]'
                }`}
              >
                {cameraSafeMode ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  onToggleModDrawer();
                }}
                aria-label="Moderatör Çekmecesi"
                aria-expanded={modDrawerOpen}
                className={`relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition active:scale-95 sm:px-3 ${
                  modDrawerOpen
                    ? 'border-[#C91868] bg-[#C91868] text-white'
                    : 'border-[#C91868]/30 bg-[#FCE9F2] text-[#C91868] hover:border-[#C91868]'
                }`}
              >
                <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Yönetim</span>
                {waitingCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C81E3D] px-1 text-[10px] font-extrabold text-white">
                    {waitingCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playPanic();
                  void onModAction({ kind: 'panic-clear' });
                }}
                aria-label="Panik Ekranı Temizle"
                title="Acil Durum: Tüm Ekranları Temizle"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#C81E3D] px-2.5 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-md transition hover:bg-[#A81631] active:scale-95 sm:px-3.5 sm:text-xs"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">PANİK / TEMİZLE</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
