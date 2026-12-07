import { useEffect, useRef } from 'react';
import { Crown, Eye, EyeOff, Heart, Lock, ShieldAlert, Volume2, VolumeX } from 'lucide-react';
import { getCountdownBreakdown, type ModActionInput, type RoomPublicState } from '@yilbasi/shared';
import { NumberTicker } from './ui/NumberTicker.js';
import { soundEngine, useSoundMute } from '../lib/soundEngine.js';

interface TopBarProps {
  roomState: RoomPublicState | null;
  connected: boolean;
  serverNow: number;
  onOpenModLogin: () => void;
  onToggleModDrawer: () => void;
  modDrawerOpen: boolean;
  cameraSafeMode: boolean;
  onToggleCameraSafeMode: () => void;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

function ScoreUnit({
  value,
  label,
  urgent,
}: {
  value: number;
  label: string;
  urgent: boolean;
}) {
  return (
    <div
      className={`flex min-w-[24px] flex-col items-center justify-center rounded-lg border px-1 py-0.5 sm:min-w-[38px] sm:rounded-xl sm:px-2 sm:py-1 ${
        urgent
          ? 'border-[#C81E3D] bg-[#C81E3D] text-white'
          : 'border-[#C91868]/18 bg-[#FFF9FC] text-[#240B18] shadow-xs'
      }`}
    >
      <NumberTicker
        value={value}
        padLength={2}
        mode="flip"
        className="font-scoreboard text-[11px] font-extrabold leading-none sm:text-sm"
      />
      <span
        className={`mt-0.5 text-[7px] font-extrabold uppercase tracking-wider sm:text-[8px] ${
          urgent ? 'text-white/90' : 'text-[#5F2F48]'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

export function TopBar({
  roomState,
  connected,
  serverNow,
  onOpenModLogin,
  onToggleModDrawer,
  modDrawerOpen,
  cameraSafeMode,
  onToggleCameraSafeMode,
  onModAction,
}: TopBarProps) {
  const [muted, toggleMute] = useSoundMute();
  const targetMs = roomState?.countdownTargetMs ?? Date.parse('2027-01-01T00:00:00+03:00');
  const cd = getCountdownBreakdown(serverNow, targetMs);
  const isMod = Boolean(roomState?.mod?.authenticated);
  const waitingCount = roomState?.mod?.waitingQueue?.length ?? 0;
  const isFinal5Sec = !cd.isNewYear && cd.totalRemainingMs <= 5000 && cd.totalRemainingMs > 0;
  const lastBeepSecRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isFinal5Sec) {
      lastBeepSecRef.current = null;
      return;
    }
    const sec = Math.ceil(cd.totalRemainingMs / 1000);
    if (sec !== lastBeepSecRef.current && sec >= 1 && sec <= 5) {
      lastBeepSecRef.current = sec;
      soundEngine.playTick(true);
    }
  }, [isFinal5Sec, cd.totalRemainingMs]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#C91868]/15 bg-[#FFF9FC]/92 shadow-[0_8px_24px_-16px_rgba(168,36,98,0.22)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-2.5 py-2 sm:px-5 sm:py-2.5">
        {/* SOL: Tatlı Toz Pembe × 2027 Logosu + Canlı Oyuncu Sayacı */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-1">
              <span className="inline-flex items-center gap-1 whitespace-nowrap font-display text-[11px] font-extrabold tracking-tight text-[#240B18] sm:text-base">
                <span className="hidden sm:inline">MANIFEST</span>
                <Heart
                  className="h-3.5 w-3.5 shrink-0 fill-[#EC5298] text-[#C91868]"
                  aria-hidden="true"
                />
                <span className="text-[#C91868]">TOZ PEMBE</span>
              </span>
              {roomState?.roomLocked && (
                <span
                  title="Oda Kilitli"
                  className="inline-flex items-center rounded-md border border-[#C91868]/30 bg-[#FCE9F2] px-1 py-0.5 text-[9px] font-bold text-[#C91868]"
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

        {/* ORTA: 2027 Geri Sayımı — Fıstık Yeşili / Porselen Stadyum Kutucukları */}
        <div
          aria-label="2027 Geri Sayımı"
          className={`flex shrink-0 items-center gap-1 rounded-2xl border px-1.5 py-1 sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${
            isFinal5Sec
              ? 'border-[#C81E3D]/60 bg-[#FCE8EC]'
              : 'border-[#C91868]/18 bg-[#FDF0F6]'
          }`}
        >
          {cd.isNewYear ? (
            <span className="font-display px-2 py-0.5 text-xs font-extrabold text-[#C91868] sm:text-sm">
              00:00 — HOŞ GELDİN 2027
            </span>
          ) : (
            <>
              <span className="hidden rounded-lg bg-[#C5DF3A] px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#1A2603] md:inline">
                2027&apos;YE
              </span>
              {cd.days > 0 && <ScoreUnit value={cd.days} label="GÜN" urgent={isFinal5Sec} />}
              <ScoreUnit value={cd.hours} label="SA" urgent={isFinal5Sec} />
              <ScoreUnit value={cd.minutes} label="DK" urgent={isFinal5Sec} />
              <ScoreUnit value={cd.seconds} label="SN" urgent={isFinal5Sec} />
            </>
          )}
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
