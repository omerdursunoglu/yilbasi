import { useEffect, useRef } from 'react';
import { Crown, Lock, ShieldAlert, Volume2, VolumeX } from 'lucide-react';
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
      className={`flex min-w-[30px] flex-col items-center justify-center rounded-lg border px-1.5 py-0.5 sm:min-w-[38px] sm:px-2 sm:py-1 ${
        urgent
          ? 'border-[#FF2E54]/65 bg-[#FF2E54]/15 text-[#FF2E54]'
          : 'border-[#F8F5EE]/12 bg-[#18181F] text-[#F4C95D]'
      }`}
    >
      <NumberTicker
        value={value}
        padLength={2}
        mode="flip"
        className="font-scoreboard text-xs font-extrabold leading-none sm:text-sm"
      />
      <span className="mt-0.5 text-[8px] font-bold uppercase tracking-wider text-[#B8B4AC]">
        {label}
      </span>
    </div>
  );
}

export function TopBar({
  roomState,
  connected,
  serverNow,
  onToggleModDrawer,
  modDrawerOpen,
  onModAction,
}: TopBarProps) {
  const [muted, toggleMute] = useSoundMute();
  const targetMs = roomState?.countdownTargetMs ?? Date.parse('2027-01-01T00:00:00+03:00');
  const cd = getCountdownBreakdown(serverNow, targetMs);
  const isMod = Boolean(roomState?.mod?.authenticated);
  const pendingCount =
    (roomState?.mod?.pendingQueue.length ?? 0) + (roomState?.mod?.waitingQueue.length ?? 0);
  const isFinal5Sec = !cd.isNewYear && cd.totalRemainingMs <= 5000 && cd.totalRemainingMs > 0;
  const lastBeepSecRef = useRef<number | null>(null);

  // Yılbaşı geri sayımı son 5 saniyede kalp atışı/tik sesi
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
    <header className="sticky top-0 z-40 w-full border-b border-[#F8F5EE]/10 bg-[#08080A]/88 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-2.5 py-2 sm:px-5 sm:py-2.5">
        {/* SOL: Tipografik 2027 × MANIFEST Logosu + Canlı Oyuncu Sayacı */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <span className="font-display whitespace-nowrap text-[11px] font-extrabold tracking-tight text-[#F8F5EE] sm:text-base">
                2027 <span className="text-[#F4C95D]">×</span> MANIFEST
              </span>
              {roomState?.roomLocked && (
                <span
                  title="Oda Kilitli"
                  className="inline-flex items-center rounded-md border border-[#F4C95D]/35 bg-[#F4C95D]/12 px-1 py-0.5 text-[9px] font-bold uppercase text-[#F4C95D]"
                >
                  <Lock className="h-2.5 w-2.5" />
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold sm:text-[11px]">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  connected
                    ? 'bg-[#C8FF00] shadow-[0_0_8px_rgba(200,255,0,0.85)]'
                    : 'bg-[#FF2E54] animate-pulse'
                }`}
              />
              <span className={connected ? 'text-[#F8F5EE]' : 'text-[#FF2E54]'}>
                {connected ? (
                  <>
                    <span className="font-scoreboard font-bold">{roomState?.players.length ?? 0}</span>{' '}
                    <span className="hidden sm:inline text-[#B8B4AC]">Kişi Sahnede</span>
                    <span className="sm:hidden text-[#B8B4AC]">Sahnede</span>
                  </>
                ) : (
                  'Bağlanıyor'
                )}
              </span>
            </div>
          </div>
        </div>

        {/* ORTA: Dijital Stadyum Skorbordu Estetiğinde 2027 GERİ SAYIMI */}
        <div
          aria-label="2027 Geri Sayımı"
          className={`flex shrink-0 items-center gap-1 rounded-xl border px-1.5 py-1 sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${
            isFinal5Sec
              ? 'border-[#FF2E54]/60 bg-[#FF2E54]/10'
              : 'border-[#F8F5EE]/10 bg-[#111115]'
          }`}
        >
          {cd.isNewYear ? (
            <span className="font-display px-2 py-0.5 text-xs font-extrabold tracking-tight text-[#F4C95D] sm:text-sm">
              00:00 — HOŞ GELDİN 2027
            </span>
          ) : (
            <>
              <span className="hidden pr-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#B8B4AC] md:inline">
                2027 GERİ SAYIMI
              </span>
              {cd.days > 0 && <ScoreUnit value={cd.days} label="GÜN" urgent={isFinal5Sec} />}
              <ScoreUnit value={cd.hours} label="SA" urgent={isFinal5Sec} />
              <ScoreUnit value={cd.minutes} label="DK" urgent={isFinal5Sec} />
              <ScoreUnit value={cd.seconds} label="SN" urgent={isFinal5Sec} />
            </>
          )}
        </div>

        {/* SAĞ: Ses Toggle + Moderatör Çekmecesi + Acil PANİK / TEMİZLE */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => toggleMute()}
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            title={muted ? 'Sesi Aç' : 'Cihaz Sesini Kapat'}
            className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border transition active:scale-95 sm:min-h-[42px] sm:min-w-[42px] ${
              muted
                ? 'border-[#F8F5EE]/12 bg-[#111115] text-[#9A958E] hover:text-[#F8F5EE]'
                : 'border-[#C8FF00]/35 bg-[#C8FF00]/10 text-[#C8FF00] hover:bg-[#C8FF00]/20'
            }`}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {isMod && (
            <>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  onToggleModDrawer();
                }}
                aria-label="Moderatör Çekmecesi"
                className={`relative inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 sm:min-h-[42px] sm:px-3 ${
                  modDrawerOpen
                    ? 'border-[#F4C95D] bg-[#F4C95D] text-[#08080A]'
                    : 'border-[#F4C95D]/35 bg-[#18181F] text-[#F4C95D] hover:border-[#F4C95D]/70'
                }`}
              >
                <Crown className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">Yönetim</span>
                {pendingCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FF2E54] px-1 text-[10px] font-extrabold text-[#F8F5EE]">
                    {pendingCount}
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FF2E54] px-2.5 text-[11px] font-extrabold uppercase tracking-wide text-[#F8F5EE] shadow-[0_6px_20px_rgba(255,46,84,0.35)] transition hover:brightness-110 active:scale-95 sm:min-h-[42px] sm:px-3.5 sm:text-xs"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">PANİK / TEMİZLE</span>
                <span className="sm:hidden">PANİK</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
