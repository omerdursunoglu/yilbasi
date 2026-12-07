import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eraser, Palette, Send, Trash2, Undo2 } from 'lucide-react';
import type { ActionAck, GameActionInput, PixelDrawPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface PixelDrawViewProps {
  state: PixelDrawPublicState;
  myPlayerId: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

// 0 = boş (silgi), 1..8 = canlı Toz Pembe + temel palet renkleri
const PALETTE: Array<{ id: number; hex: string; label: string }> = [
  { id: 1, hex: '#240B18', label: 'Koyu Vişne' },
  { id: 2, hex: '#C91868', label: 'Şeker Pembe' },
  { id: 3, hex: '#C5DF3A', label: 'Fıstık Yeşili' },
  { id: 4, hex: '#F5C43D', label: 'Yıldız Sarısı' },
  { id: 5, hex: '#06D6A0', label: 'Zümrüt' },
  { id: 6, hex: '#38BDF8', label: 'Gök Mavisi' },
  { id: 7, hex: '#9D4EDD', label: 'Mor' },
  { id: 8, hex: '#EA580C', label: 'Turuncu' },
];

const COLOR_HEX_MAP: Record<number, string> = Object.fromEntries(PALETTE.map((p) => [p.id, p.hex]));

export function PixelDrawView({
  state,
  myPlayerId,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: PixelDrawViewProps) {
  const isDrawer = myPlayerId !== null && myPlayerId === state.drawerId;
  const [selectedColor, setSelectedColor] = useState<number>(2);
  const [localPixels, setLocalPixels] = useState<number[]>(state.pixels);
  const [guessDraft, setGuessDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isPaintingRef = useRef(false);
  const pendingDeltasRef = useRef<Map<number, number>>(new Map());
  const flushTimerRef = useRef<number | null>(null);

  // Tur değiştiğinde veya çizen değilken sunucu pikselleriyle senkronize ol
  useEffect(() => {
    if (!isDrawer || state.phase !== 'drawing') {
      setLocalPixels(state.pixels);
    }
  }, [state.pixels, isDrawer, state.phase]);

  useEffect(() => {
    setLocalPixels(state.pixels);
    pendingDeltasRef.current.clear();
    setErrorMsg(null);
    setGuessDraft('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.roundId]);

  const flushDeltas = useCallback(() => {
    flushTimerRef.current = null;
    if (pendingDeltasRef.current.size === 0) return;
    const deltas = Array.from(pendingDeltasRef.current.entries()).map(([index, color]) => ({
      index,
      color,
    }));
    pendingDeltasRef.current.clear();
    void onAction({
      kind: 'pixel-draw:stroke',
      roundId: state.roundId,
      deltas,
    });
  }, [onAction, state.roundId]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
    };
  }, []);

  const paintCell = (index: number) => {
    if (!isDrawer || state.phase !== 'drawing' || isAfk || isPaused) return;
    if (index < 0 || index >= 100) return;
    setLocalPixels((prev) => {
      if (prev[index] === selectedColor) return prev;
      const next = [...prev];
      next[index] = selectedColor;
      return next;
    });
    pendingDeltasRef.current.set(index, selectedColor);
    if (flushTimerRef.current === null) {
      flushTimerRef.current = window.setTimeout(flushDeltas, 95);
    }
  };

  const handlePointerPaintAt = (clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY);
    const idxAttr = el?.getAttribute('data-pixel-idx');
    if (idxAttr !== null && idxAttr !== undefined) {
      const idx = Number(idxAttr);
      if (Number.isInteger(idx)) {
        paintCell(idx);
      }
    }
  };

  const handleUndo = async () => {
    if (!isDrawer || state.phase !== 'drawing' || isPaused) return;
    soundEngine.playTap();
    flushDeltas();
    const res = await onAction({ kind: 'pixel-draw:undo', roundId: state.roundId });
    if (res.ok) {
      // Sunucu state'i gelince senkronize olur; yerel önizlemeyi de güncelleyeceğiz
    }
  };

  // Undo/clear sonrası sunucu piksellerini yakala
  useEffect(() => {
    if (isDrawer && pendingDeltasRef.current.size === 0 && !isPaintingRef.current) {
      setLocalPixels(state.pixels);
    }
  }, [state.pixels, isDrawer]);

  const handleClear = async () => {
    if (!isDrawer || state.phase !== 'drawing' || isPaused) return;
    soundEngine.playTap();
    pendingDeltasRef.current.clear();
    setLocalPixels(new Array<number>(100).fill(0));
    await onAction({ kind: 'pixel-draw:clear', roundId: state.roundId });
  };

  const handleGuessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guessDraft.trim();
    if (!trimmed || busy || state.mySolved || isDrawer) return;
    setBusy(true);
    setErrorMsg(null);
    const res = await onAction({
      kind: 'pixel-draw:guess',
      roundId: state.roundId,
      text: trimmed,
    });
    setBusy(false);
    if (res.ok) {
      setGuessDraft('');
    } else {
      soundEngine.playWrong();
      setErrorMsg(res.message ?? 'Tahmin gönderilemedi.');
    }
  };

  const renderedPixels = isDrawer && state.phase === 'drawing' ? localPixels : state.pixels;

  return (
    <div className="space-y-4">
      {/* Üst Bilgi */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2F7EE] px-3 py-1 text-xs font-extrabold text-[#0C7A4D] dark:bg-[#103827] dark:text-[#4ADE80]">
            <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            Tur {state.roundNumber}/{state.totalRounds}
          </span>
          <span className="rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
            Çizen: <strong className="text-[#C91868] dark:text-[#FF6BB0]">{state.drawerNickname}</strong>
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#7D4B65] dark:bg-[#200E19] dark:text-[#B488A0]">
            {state.category}
          </span>
        </div>
        <span className="font-scoreboard text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
          {state.solvedPlayerIds.length} kişi bildi
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      {/* Çizen için Gizli Kelime Banner */}
      {isDrawer && state.secretWordForDrawer && state.phase === 'drawing' && (
        <div className="rounded-2xl bg-[#EAF4B6] px-4 py-3 text-center dark:bg-[#2B3709]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#4F6603] dark:text-[#C5DF3A]">
            Çizeceğin Kelime
          </div>
          <div className="font-display text-xl font-extrabold text-[#1A2603] dark:text-[#DDF46E] sm:text-2xl">
            {state.secretWordForDrawer}
          </div>
        </div>
      )}

      {/* 10x10 Piksel Tuval */}
      <div className="rounded-[24px] bg-[#FDF2F7] p-4 dark:bg-[#2B1422] sm:p-5">
        <div
          className={`mx-auto grid aspect-square w-full max-w-[340px] select-none grid-cols-10 gap-[2px] rounded-2xl border-2 border-[#C91868]/20 bg-[#F7D1E3]/50 p-1.5 dark:border-[#FF6BB0]/25 dark:bg-[#1B0C15] ${
            isDrawer && state.phase === 'drawing' ? 'cursor-crosshair' : ''
          }`}
          style={{ touchAction: isDrawer && state.phase === 'drawing' ? 'none' : 'auto' }}
          onPointerDown={(e) => {
            if (!isDrawer || state.phase !== 'drawing' || isAfk || isPaused) return;
            isPaintingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            handlePointerPaintAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isPaintingRef.current) return;
            handlePointerPaintAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            isPaintingRef.current = false;
            flushDeltas();
          }}
          onPointerCancel={() => {
            isPaintingRef.current = false;
            flushDeltas();
          }}
        >
          {renderedPixels.map((colorId, idx) => (
            <div
              key={idx}
              data-pixel-idx={idx}
              className="aspect-square rounded-[3px] transition-colors duration-75"
              style={{
                backgroundColor: colorId === 0 ? '#FFFFFF' : COLOR_HEX_MAP[colorId] ?? '#240B18',
              }}
            />
          ))}
        </div>

        {/* Çizen için Renk Paleti & Araçlar */}
        {isDrawer && state.phase === 'drawing' && (
          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {PALETTE.map((c) => {
                const active = selectedColor === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    title={c.label}
                    onClick={() => {
                      soundEngine.playPop();
                      setSelectedColor(c.id);
                    }}
                    className={`h-9 w-9 rounded-full border-2 transition active:scale-90 ${
                      active
                        ? 'scale-110 border-[#240B18] ring-2 ring-[#C91868] dark:border-white'
                        : 'border-white/80 dark:border-[#200E19]'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setSelectedColor(0);
                }}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition ${
                  selectedColor === 0
                    ? 'bg-[#C91868] text-white'
                    : 'bg-white text-[#5F2F48] hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#DAB5C9]'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Silgi</span>
              </button>
              <button
                type="button"
                onClick={() => void handleUndo()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#DAB5C9]"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Geri Al</span>
              </button>
              <button
                type="button"
                onClick={() => void handleClear()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FFF0F3] px-3 text-xs font-extrabold text-[#C81E3D] transition hover:bg-[#FFE4E9] dark:bg-[#43121E] dark:text-[#FDA4AF]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Temizle</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tahmin Alanı (Çizen dışındakiler için) */}
      {state.phase === 'drawing' && !isDrawer && (
        <div className="rounded-2xl bg-[#FFF9FC] p-4 dark:bg-[#22101B]">
          {state.mySolved ? (
            <div className="flex items-center justify-center gap-2 py-1 text-sm font-extrabold text-[#0C7A4D] dark:text-[#4ADE80]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>Doğru bildin! Diğer oyuncuların tahminleri bekleniyor...</span>
            </div>
          ) : (
            <form onSubmit={(e) => void handleGuessSubmit(e)} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                maxLength={60}
                value={guessDraft}
                onChange={(e) => setGuessDraft(e.target.value)}
                placeholder="Çizilen kelimeyi tahmin et..."
                disabled={isAfk || busy || isPaused}
                className="candy-input min-h-[46px] flex-1 rounded-2xl px-4 text-sm font-bold text-[#240B18] dark:text-[#FCEEF5]"
              />
              <button
                type="submit"
                disabled={isAfk || busy || isPaused || guessDraft.trim().length === 0}
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold text-white transition hover:bg-[#B0145A] disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Tahmin Et</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Canlı Bildirimler (Doğru cevaplar gizlenir!) */}
      {state.notifications.length > 0 && state.phase === 'drawing' && (
        <div className="flex flex-wrap gap-1.5">
          {state.notifications.slice(-6).map((n) => (
            <span
              key={n.id}
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                n.type === 'solved'
                  ? 'bg-[#E2F7EE] font-extrabold text-[#0C7A4D] dark:bg-[#103827] dark:text-[#4ADE80]'
                  : 'bg-[#FDF2F7] text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]'
              }`}
            >
              {n.type === 'solved' ? n.text : `${n.nickname}: ${n.text}`}
            </span>
          ))}
        </div>
      )}

      {/* Tur Sonu Reveal */}
      {state.reveal && (state.phase === 'reveal' || state.phase === 'finished') && (
        <div className="space-y-2.5 rounded-2xl bg-[#FFF9FC] p-4 dark:bg-[#22101B]">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FDF2F7] px-4 py-3 dark:bg-[#2B1422]">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
                Doğru Kelime
              </div>
              <div className="font-display text-lg font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                {state.reveal.word}
              </div>
            </div>
            <span className="font-scoreboard rounded-full bg-[#EAF4B6] px-3 py-1 text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]">
              Çizen ({state.drawerNickname}): +{state.reveal.drawerPoints} puan
            </span>
          </div>

          {state.reveal.solvedBy.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {state.reveal.solvedBy.map((s) => (
                <div
                  key={s.playerId}
                  className="flex items-center justify-between rounded-xl bg-[#FDF2F7] px-3 py-2 text-xs dark:bg-[#2B1422]"
                >
                  <span className="font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                    #{s.rank} {s.nickname}
                  </span>
                  <span className="font-scoreboard rounded-full bg-[#E2F7EE] px-2.5 py-0.5 font-extrabold text-[#0C7A4D] dark:bg-[#103827] dark:text-[#4ADE80]">
                    +{s.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-[#FFF0F3] px-3.5 py-2 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
}
