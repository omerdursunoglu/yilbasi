import { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import mpegts from 'mpegts.js';
import {
  Maximize2,
  Minimize2,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface TikTokLiveResponse {
  ok: boolean;
  sourceUrl?: string;
  uniqueId?: string;
  nickname?: string;
  title?: string;
  isLive?: boolean;
  hlsUrl?: string | null;
  audioOnlyHlsUrl?: string | null;
  flvUrl?: string | null;
  message?: string;
}

interface TikTokLiveFloatProps {
  open: boolean;
  tiktokLiveUrl: string;
  onClose: () => void;
}

export function TikTokIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.76a4.85 4.85 0 0 1-1.01-.07Z" />
    </svg>
  );
}

const DEFAULT_WIDTH = 144;
const DEFAULT_HEIGHT = 278;
const MINIMIZED_WIDTH = 132;
const MINIMIZED_HEIGHT = 36;

export function TikTokLiveFloat({
  open,
  tiktokLiveUrl,
  onClose,
}: TikTokLiveFloatProps) {
  const [minimized, setMinimized] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [streamInfo, setStreamInfo] = useState<TikTokLiveResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 12, y: 72 };
    return {
      x: Math.max(8, window.innerWidth - DEFAULT_WIDTH - 12),
      y: 72,
    };
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const mpegtsRef = useRef<mpegts.Player | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const clampPos = useCallback(
    (x: number, y: number, isMin: boolean) => {
      if (typeof window === 'undefined') return { x, y };
      const w = isMin ? MINIMIZED_WIDTH : DEFAULT_WIDTH;
      const h = isMin ? MINIMIZED_HEIGHT : DEFAULT_HEIGHT;
      const maxX = Math.max(8, window.innerWidth - w - 8);
      const maxY = Math.max(8, window.innerHeight - h - 8);
      return {
        x: Math.min(Math.max(8, x), maxX),
        y: Math.min(Math.max(8, y), maxY),
      };
    },
    []
  );

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPos(prev.x, prev.y, minimized));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPos, minimized]);

  useEffect(() => {
    setPos((prev) => clampPos(prev.x, prev.y, minimized));
  }, [minimized, clampPos]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const fetchStream = () => {
      const apiBase = import.meta.env.VITE_API_URL ?? '';
      fetch(`${apiBase}/api/tiktok-live`)
        .then(async (res) => {
          const data = (await res.json()) as TikTokLiveResponse;
          if (cancelled) return;
          setStreamInfo(data);
          if (!data.isLive || (!data.hlsUrl && !data.audioOnlyHlsUrl && !data.flvUrl)) {
            setErrorMsg(data.message ?? 'Yayın şu an kapalı — başlayınca otomatik açılır.');
          } else {
            setErrorMsg(null);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setErrorMsg('Yayına bağlanılamadı.');
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });
    };

    fetchStream();

    return () => {
      cancelled = true;
    };
  }, [open, tiktokLiveUrl, reloadTick]);

  // Yayın kapalıysa veya kesildiyse her 5 saniyede bir otomatik tekrar kontrol et
  useEffect(() => {
    if (!open || loading) return;
    if (streamInfo?.isLive && !errorMsg) return;

    const timer = window.setTimeout(() => {
      setReloadTick((t) => t + 1);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [open, loading, streamInfo?.isLive, errorMsg]);

  useEffect(() => {
    const video = videoRef.current;
    if (!open || !video) return;

    const hlsUrl = streamInfo?.hlsUrl || streamInfo?.audioOnlyHlsUrl;
    const flvUrl = streamInfo?.flvUrl;
    if (!streamInfo?.isLive || (!hlsUrl && !flvUrl)) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (mpegtsRef.current) {
      mpegtsRef.current.destroy();
      mpegtsRef.current = null;
    }

    const tryPlay = () => {
      video.muted = muted;
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Mobil tarayıcı sesli otomatik oynatmayı engellerse sessiz başlat
          video.muted = true;
          setMuted(true);
          video.play().catch(() => {});
        });
      }
    };

    let disposed = false;

    const startHls = () => {
      if (disposed || !hlsUrl) {
        if (!disposed) setErrorMsg('Yayın akışı başlatılamadı.');
        return;
      }

      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          liveSyncDurationCount: 1,
          liveMaxLatencyDurationCount: 3,
          liveDurationInfinity: true,
          maxLiveSyncPlaybackRate: 1.5,
          backBufferLength: 4,
          maxBufferLength: 4,
          maxMaxBufferLength: 8,
        });
        hlsRef.current = hls;
        hls.loadSource(hlsUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          tryPlay();
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setErrorMsg('Yayın akışı kesildi.');
            hls.destroy();
            hlsRef.current = null;
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = hlsUrl;
        const jumpToLiveEdge = () => {
          try {
            if (video.seekable.length > 0) {
              const liveEnd = video.seekable.end(video.seekable.length - 1);
              if (Number.isFinite(liveEnd) && liveEnd - video.currentTime > 2.5) {
                video.currentTime = Math.max(0, liveEnd - 0.5);
              }
            }
          } catch {
            // Safari seekable henüz hazır değilse yoksay
          }
        };
        video.addEventListener(
          'loadedmetadata',
          () => {
            tryPlay();
            jumpToLiveEdge();
          },
          { once: true }
        );
        video.addEventListener('playing', jumpToLiveEdge, { once: true });
      } else {
        setErrorMsg('Tarayıcı canlı yayını desteklemiyor.');
      }
    };

    // En düşük gecikme (~0.5-1.5 sn) için önce HTTP-FLV (mpegts.js) dene; olmazsa HLS'e düş
    if (flvUrl && mpegts.isSupported()) {
      const player = mpegts.createPlayer(
        {
          type: 'flv',
          isLive: true,
          url: flvUrl,
          hasAudio: true,
          hasVideo: true,
        },
        {
          enableWorker: true,
          enableStashBuffer: false,
          stashInitialSize: 128,
          liveBufferLatencyChasing: true,
          liveBufferLatencyMaxLatency: 1.2,
          liveBufferLatencyMinRemain: 0.3,
          liveSync: true,
          liveSyncMaxLatency: 1.5,
          liveSyncTargetLatency: 0.5,
          liveSyncPlaybackRate: 1.15,
        }
      );
      mpegtsRef.current = player;
      player.attachMediaElement(video);
      player.load();
      tryPlay();
      player.on(mpegts.Events.ERROR, () => {
        if (mpegtsRef.current) {
          mpegtsRef.current.destroy();
          mpegtsRef.current = null;
        }
        startHls();
      });
    } else {
      startHls();
    }

    // Uzun yayınlarda gecikme birikmesini önlemek için periyodik canlı uç yakalama
    const driftTimer = window.setInterval(() => {
      if (disposed || video.paused) return;
      try {
        if (video.buffered.length > 0) {
          const bufEnd = video.buffered.end(video.buffered.length - 1);
          if (Number.isFinite(bufEnd) && bufEnd - video.currentTime > 2.2) {
            video.currentTime = Math.max(0, bufEnd - 0.35);
          }
        }
      } catch {
        // yoksay
      }
    }, 4000);

    return () => {
      disposed = true;
      window.clearInterval(driftTimer);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (mpegtsRef.current) {
        mpegtsRef.current.destroy();
        mpegtsRef.current = null;
      }
    };
    // muted değiştiğinde stream'i yeniden yükleme, ayrı effect ile yönet
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, streamInfo]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
    }
  }, [muted]);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      drag.moved = true;
    }
    setPos(clampPos(drag.originX + dx, drag.originY + dy, minimized));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  if (!open) return null;

  const isLivePlaying = Boolean(streamInfo?.isLive && !errorMsg);

  return (
    <div
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      className={`fixed z-40 select-none overflow-hidden border border-[#F5CEE0] bg-[#160811]/95 text-white shadow-[0_14px_36px_-10px_rgba(36,11,24,0.65)] backdrop-blur-md transition-[width,border-radius] duration-200 dark:border-[#FF6BB0]/30 ${
        minimized ? 'rounded-full' : 'w-[144px] rounded-2xl sm:w-[164px]'
      }`}
      aria-label="Canlı Yayın Penceresi"
    >
      {/* Video elementi küçültülse bile sesin kesilmemesi için DOM'da kalır */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={
          minimized
            ? 'pointer-events-none fixed h-px w-px overflow-hidden opacity-0'
            : 'relative aspect-[9/16] w-full cursor-grab touch-none bg-[#12060D] active:cursor-grabbing'
        }
      >
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted={muted}
          className="h-full w-full object-cover"
        />

        {/* Üst sürükleme ve canlı rozeti */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/75 via-black/30 to-transparent px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-1">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isLivePlaying ? 'animate-pulse bg-[#FF2E93]' : 'bg-white/50'
              }`}
            />
            <span className="truncate text-[10px] font-extrabold tracking-wide text-white/95">
              {streamInfo?.nickname || 'Canlı'}
            </span>
          </div>
          <TikTokIcon className="h-3 w-3 shrink-0 text-white/80" />
        </div>

        {/* Yükleniyor / Çevrimdışı / Hata durumu */}
        {(loading || !isLivePlaying) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#160811]/85 p-3 text-center">
            <TikTokIcon className="h-6 w-6 text-[#FF6BB0]" />
            <p className="text-[11px] font-bold leading-snug text-white/90">
              {loading
                ? 'Yayın açılıyor...'
                : errorMsg || 'Yayın şu an aktif değil'}
            </p>
            {!loading && (
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                className="inline-flex items-center gap-1 rounded-full bg-[#C91868] px-2.5 py-1 text-[10px] font-extrabold text-white transition hover:bg-[#AD1258] active:scale-95"
              >
                <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                Yenile
              </button>
            )}
          </div>
        )}
      </div>

      {/* Alt kontrol çubuğu (küçült + sesi kapat + kapat) veya küçültülmüş hap */}
      {minimized ? (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="flex cursor-grab touch-none items-center gap-1 px-2 py-1 active:cursor-grabbing"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isLivePlaying ? 'animate-pulse bg-[#FF2E93]' : 'bg-white/40'
            }`}
          />
          <TikTokIcon className="h-3.5 w-3.5 shrink-0 text-[#FF6BB0]" />
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label="Yayını Büyüt"
            title="Büyüt"
            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-90"
          >
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            className={`flex h-6 w-6 items-center justify-center rounded-full transition active:scale-90 ${
              muted
                ? 'bg-[#C81E3D] text-white'
                : 'bg-[#C5DF3A] text-[#1A2603]'
            }`}
          >
            {muted ? (
              <VolumeX className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yayını Kapat"
            title="Kapat"
            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white active:scale-90"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-1 bg-[#200E19] px-1.5 py-1">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label="Küçült"
            title="Küçült (Sadece Ses)"
            className="flex h-6 flex-1 items-center justify-center rounded-lg bg-white/10 text-white/90 transition hover:bg-white/20 active:scale-95"
          >
            <Minimize2 className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            className={`flex h-6 flex-1 items-center justify-center rounded-lg transition active:scale-95 ${
              muted
                ? 'bg-[#C81E3D] text-white hover:bg-[#A81631]'
                : 'bg-[#C5DF3A] text-[#1A2603] hover:brightness-95'
            }`}
          >
            {muted ? (
              <VolumeX className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yayını Kapat"
            title="Kapat"
            className="flex h-6 w-7 items-center justify-center rounded-lg bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white active:scale-95"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
