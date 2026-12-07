import {
  Crown,
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ModActionInput, RoomPublicState } from '@yilbasi/shared';
import { soundEngine, useSoundMute } from '../lib/soundEngine.js';
import { TikTokIcon } from './TikTokLiveFloat.js';

interface TopBarProps {
  roomState: RoomPublicState | null;
  connected: boolean;
  showModControls?: boolean;
  onToggleModDrawer: () => void;
  modDrawerOpen: boolean;
  cameraSafeMode: boolean;
  onToggleCameraSafeMode: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  liveStreamOpen: boolean;
  onToggleLiveStream: () => void;
  showSwitchUser?: boolean;
  onSwitchUser?: () => void;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

export function TopBar({
  roomState,
  connected,
  showModControls,
  onToggleModDrawer,
  modDrawerOpen,
  cameraSafeMode,
  onToggleCameraSafeMode,
  isFullscreen,
  onToggleFullscreen,
  isDark,
  onToggleTheme,
  liveStreamOpen,
  onToggleLiveStream,
  showSwitchUser,
  onSwitchUser,
  onModAction,
}: TopBarProps) {
  const [muted, toggleMute] = useSoundMute();
  const isMod = showModControls ?? Boolean(roomState?.mod?.authenticated);
  const waitingCount = roomState?.mod?.waitingQueue?.length ?? 0;

  return (
    <header className="sticky top-0 z-40 w-full bg-white/82 shadow-[0_6px_28px_-14px_rgba(136,20,74,0.14)] backdrop-blur-xl dark:bg-[#200E19]/88 dark:shadow-[0_6px_28px_-14px_rgba(0,0,0,0.65)] dark:ring-1 dark:ring-[#FFB6D9]/10">
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 sm:px-5 ${
          isFullscreen ? 'py-1.5 sm:py-2' : 'py-2.5'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#FCE6F0] text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-display text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-base">
                Ana Sayfa
              </span>
              {roomState?.roomLocked && (
                <span
                  title="Oda Kilitli"
                  className="inline-flex shrink-0 items-center rounded-full bg-[#FCE6F0] p-1 text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[11px] font-bold">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  connected ? 'bg-[#98B814] dark:bg-[#C5DF3A]' : 'bg-[#C81E3D] dark:bg-[#FB7185] animate-pulse'
                }`}
              />
              <span
                className={
                  connected
                    ? 'text-[#5F2F48] dark:text-[#DAB5C9]'
                    : 'text-[#C81E3D] dark:text-[#FB7185]'
                }
              >
                {connected ? (
                  <>
                    <span className="font-scoreboard font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {roomState?.players.length ?? 0}
                    </span>{' '}
                    sahnede
                  </>
                ) : (
                  'Bağlanıyor...'
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onToggleLiveStream();
            }}
            aria-label={liveStreamOpen ? 'Canlı Yayını Kapat' : 'Canlı Yayını Aç'}
            aria-pressed={liveStreamOpen}
            title={liveStreamOpen ? 'Canlı Yayını Kapat' : 'Canlı Yayını Aç'}
            className={`relative flex min-h-[40px] min-w-[40px] items-center justify-center rounded-2xl transition active:scale-95 sm:min-h-[44px] sm:min-w-[44px] ${
              liveStreamOpen
                ? 'bg-[#240B18] text-white shadow-sm ring-2 ring-[#FF2E93]/70 dark:bg-[#FF2E93] dark:text-white'
                : 'bg-[#FDF2F7] text-[#C91868] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]'
            }`}
          >
            <TikTokIcon className="h-4 w-4" />
            <span
              aria-hidden="true"
              className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#FF2E93] ring-2 ring-white dark:ring-[#200E19]"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onToggleTheme();
            }}
            aria-label={isDark ? 'Aydınlık Moda Geç' : 'Karanlık Moda Geç'}
            aria-pressed={isDark}
            title={isDark ? 'Aydınlık Mod' : 'Karanlık Mod'}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-2xl bg-[#FDF2F7] text-[#C91868] transition hover:bg-[#FCE2EE] active:scale-95 dark:bg-[#2B1422] dark:text-[#F5C43D] dark:hover:bg-[#381B2C] sm:min-h-[44px] sm:min-w-[44px]"
          >
            {isDark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleFullscreen()}
            aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Modunu Aç'}
            aria-pressed={isFullscreen}
            title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Modu'}
            className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-2xl transition active:scale-95 sm:min-h-[44px] sm:min-w-[44px] ${
              isFullscreen
                ? 'bg-[#C91868] text-white shadow-sm hover:bg-[#AD1258]'
                : 'bg-[#FDF2F7] text-[#C91868] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleMute()}
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            aria-pressed={!muted}
            title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-2xl transition active:scale-95 sm:min-h-[44px] sm:min-w-[44px] ${
              muted
                ? 'bg-[#FDF2F7] text-[#7D4B65] hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#B488A0] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]'
                : 'bg-[#C5DF3A] text-[#1A2603] hover:brightness-95'
            }`}
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {showSwitchUser && onSwitchUser && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                onSwitchUser();
              }}
              aria-label="Yeni Kullanıcı Olarak Devam Et"
              title="Yeni Kullanıcı Olarak Devam Et"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-2xl bg-[#FDF2F7] px-2.5 text-xs font-extrabold text-[#7D4B65] transition hover:bg-[#FCE2EE] hover:text-[#240B18] active:scale-95 dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5] sm:min-h-[44px] sm:px-3"
            >
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Yeni Kullanıcı</span>
            </button>
          )}

          {isMod && (
            <>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  onToggleCameraSafeMode();
                }}
                aria-label={cameraSafeMode ? 'Kamera Gizliliğini Kapat' : 'Kamera Gizliliğini Aç'}
                aria-pressed={cameraSafeMode}
                title="Kamera Modu: Onay bekleyen mesajları gizle"
                className={`hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl transition active:scale-95 sm:flex ${
                  cameraSafeMode
                    ? 'bg-[#DDF6EB] text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                    : 'bg-[#FDF2F7] text-[#5F2F48] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]'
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
                aria-label="Yönetim Panelini Aç"
                title="Yönetim Panelini Aç"
                aria-expanded={modDrawerOpen}
                className={`relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-xs font-extrabold transition active:scale-95 sm:min-h-[44px] sm:min-w-[44px] sm:px-3 ${
                  modDrawerOpen
                    ? 'bg-[#C91868] text-white'
                    : 'bg-[#FDF2F7] text-[#C91868] hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#FF6BB0] dark:hover:bg-[#381B2C]'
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
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-2xl bg-[#C81E3D] px-2.5 text-xs font-extrabold text-white transition hover:bg-[#A81631] active:scale-95 sm:min-h-[44px] sm:min-w-[44px] sm:px-3"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Panik</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
