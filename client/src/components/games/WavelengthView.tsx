import { useRef, useState } from 'react';
import { CheckCircle2, Lock, Radio, Send, Sparkles } from 'lucide-react';
import type { ActionAck, GameActionInput, WavelengthPublicState } from '@yilbasi/shared';
import { RoundTimerBar } from './RoundTimerBar.js';
import { soundEngine } from '../../lib/soundEngine.js';

interface WavelengthViewProps {
  state: WavelengthPublicState;
  myPlayerId: string | null;
  serverNow: number;
  isPaused: boolean;
  isAfk: boolean;
  onAction: (action: GameActionInput) => Promise<ActionAck>;
}

function polarToCartesian(cx: number, cy: number, r: number, value0to100: number) {
  // 0 -> 180 deg (left), 100 -> 0 deg (right)
  const angleRad = ((180 - (value0to100 / 100) * 180) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy - r * Math.sin(angleRad),
  };
}

function describeArc(cx: number, cy: number, r: number, startVal: number, endVal: number): string {
  const s = Math.max(0, Math.min(100, startVal));
  const e = Math.max(0, Math.min(100, endVal));
  const p1 = polarToCartesian(cx, cy, r, s);
  const p2 = polarToCartesian(cx, cy, r, e);
  const largeArc = Math.abs(e - s) > 100 ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

export function WavelengthView({
  state,
  myPlayerId,
  serverNow,
  isPaused,
  isAfk,
  onAction,
}: WavelengthViewProps) {
  const isMedium = myPlayerId !== null && myPlayerId === state.mediumId;
  const [clueDraft, setClueDraft] = useState('');
  const [dialValue, setDialValue] = useState<number>(50);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);

  const lockedGuess = state.myGuess;
  const displayNeedle = lockedGuess !== null ? lockedGuess : dialValue;

  const updateDialFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + (155 / 185) * rect.height;
    const dx = clientX - cx;
    const dy = cy - clientY;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < -45) deg = 180;
    else if (deg < 0) deg = dx >= 0 ? 0 : 180;
    const clampedDeg = Math.max(0, Math.min(180, deg));
    const val = Math.round(((180 - clampedDeg) / 180) * 100);
    setDialValue(val);
  };

  const handleSubmitClue = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = clueDraft.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setErrorMsg(null);
    const res = await onAction({
      kind: 'wavelength:clue',
      roundId: state.roundId,
      clue: trimmed,
    });
    setBusy(false);
    if (res.ok) {
      soundEngine.playSuccess();
      setClueDraft('');
    } else {
      soundEngine.playWrong();
      setErrorMsg(res.message ?? 'İpucu gönderilemedi.');
    }
  };

  const handleLockGuess = async () => {
    if (busy || lockedGuess !== null) return;
    setBusy(true);
    setErrorMsg(null);
    const res = await onAction({
      kind: 'wavelength:guess',
      roundId: state.roundId,
      value: dialValue,
    });
    setBusy(false);
    if (res.ok) {
      soundEngine.playChime();
    } else {
      soundEngine.playWrong();
      setErrorMsg(res.message ?? 'Tahmin kilitlenemedi.');
    }
  };

  const showTargetOnDial =
    state.targetForMedium !== null && (isMedium || state.phase === 'reveal' || state.phase === 'finished');
  const targetVal = state.targetForMedium ?? 50;

  const canDragDial =
    !isAfk && !isMedium && state.phase === 'guessing' && lockedGuess === null && !isPaused;

  const needleTip = polarToCartesian(160, 155, 108, displayNeedle);
  const targetTip = polarToCartesian(160, 155, 120, targetVal);

  return (
    <div className="space-y-4">
      {/* Üst Bilgi & Süre */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3E8FF] px-3 py-1 text-xs font-extrabold text-[#7E22CE] dark:bg-[#2E1645] dark:text-[#D8B4FE]">
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            Tur {state.roundNumber}/{state.totalRounds}
          </span>
          <span className="rounded-full bg-[#FDF2F7] px-3 py-1 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]">
            Medyum: <strong className="text-[#C91868] dark:text-[#FF6BB0]">{state.mediumNickname}</strong>
          </span>
        </div>
        <span className="font-scoreboard text-xs font-bold text-[#7D4B65] dark:text-[#B488A0]">
          {state.guessedPlayerIds.length} tahmin kilitlendi
        </span>
      </div>

      <RoundTimerBar
        startedAt={state.startedAt}
        endsAt={state.endsAt}
        serverNow={serverNow}
        isPaused={isPaused}
      />

      {/* İki Uçlu Skala Kartı */}
      <div className="rounded-[24px] bg-[#FDF2F7] p-4 dark:bg-[#2B1422] sm:p-6">
        <div className="mb-3 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white px-3.5 py-2.5 text-left shadow-sm dark:bg-[#200E19]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#0C7A4D] dark:text-[#4ADE80]">
              0 • Sol Uç
            </div>
            <div className="mt-0.5 text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-base">
              {state.scale.left}
            </div>
          </div>
          <div className="rounded-2xl bg-white px-3.5 py-2.5 text-right shadow-sm dark:bg-[#200E19]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#C91868] dark:text-[#FF6BB0]">
              Sağ Uç • 100
            </div>
            <div className="mt-0.5 text-sm font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-base">
              {state.scale.right}
            </div>
          </div>
        </div>

        {/* Yarım Daire Neon Kadran */}
        <div className="relative mx-auto w-full max-w-[360px]">
          <svg
            ref={svgRef}
            viewBox="0 0 320 185"
            className={`w-full select-none overflow-visible ${canDragDial ? 'cursor-grab active:cursor-grabbing' : ''}`}
            style={{ touchAction: canDragDial ? 'none' : 'auto' }}
            onPointerDown={(e) => {
              if (!canDragDial) return;
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateDialFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!canDragDial || !draggingRef.current) return;
              updateDialFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
          >
            <defs>
              <linearGradient id="wl-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#06D6A0" />
                <stop offset="50%" stopColor="#F5C43D" />
                <stop offset="100%" stopColor="#EC5298" />
              </linearGradient>
            </defs>

            {/* Arka Plan Yayı */}
            <path
              d={describeArc(160, 155, 118, 0, 100)}
              fill="none"
              stroke="rgba(125,75,101,0.16)"
              strokeWidth="26"
              strokeLinecap="round"
            />

            {/* Neon Ana Yay */}
            <path
              d={describeArc(160, 155, 118, 0, 100)}
              fill="none"
              stroke="url(#wl-arc-grad)"
              strokeWidth="12"
              strokeLinecap="round"
              opacity={0.45}
            />

            {/* Gizli Hedef Bölgesi (Sadece Medyum veya Reveal'da parlar) */}
            {showTargetOnDial && (
              <>
                <path
                  d={describeArc(160, 155, 118, Math.max(0, targetVal - 18), Math.min(100, targetVal + 18))}
                  fill="none"
                  stroke="#F5C43D"
                  strokeWidth="26"
                  opacity={0.35}
                />
                <path
                  d={describeArc(160, 155, 118, Math.max(0, targetVal - 10), Math.min(100, targetVal + 10))}
                  fill="none"
                  stroke="#C5DF3A"
                  strokeWidth="26"
                  opacity={0.65}
                />
                <path
                  d={describeArc(160, 155, 118, Math.max(0, targetVal - 4), Math.min(100, targetVal + 4))}
                  fill="none"
                  stroke="#0C7A4D"
                  strokeWidth="28"
                />
                <circle cx={targetTip.x} cy={targetTip.y} r="6" fill="#0C7A4D" stroke="#FFFFFF" strokeWidth="2" />
              </>
            )}

            {/* Reveal: Tüm Oyuncuların İbreleri */}
            {state.reveal?.guesses.map((g) => {
              const pt = polarToCartesian(160, 155, 96, g.value);
              const isMe = g.playerId === myPlayerId;
              return (
                <g key={g.playerId}>
                  <line
                    x1="160"
                    y1="155"
                    x2={pt.x}
                    y2={pt.y}
                    stroke={isMe ? '#C91868' : '#7D4B65'}
                    strokeWidth={isMe ? 3 : 2}
                    strokeDasharray={isMe ? undefined : '4 3'}
                    opacity={0.85}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isMe ? 6 : 4.5}
                    fill={g.tier === 'bullseye' ? '#0C7A4D' : isMe ? '#C91868' : '#5F2F48'}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                </g>
              );
            })}

            {/* Aktif Tahmin İbresi (Guessing fazında tahminciler için) */}
            {!isMedium && (state.phase === 'guessing' || lockedGuess !== null) && state.phase !== 'reveal' && (
              <g>
                <line
                  x1="160"
                  y1="155"
                  x2={needleTip.x}
                  y2={needleTip.y}
                  stroke="#C91868"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <circle cx={needleTip.x} cy={needleTip.y} r="8" fill="#C91868" stroke="#FFFFFF" strokeWidth="2.5" />
              </g>
            )}

            {/* Merkez Pivot */}
            <circle cx="160" cy="155" r="10" fill="#240B18" stroke="#FFFFFF" strokeWidth="3" />
          </svg>

          {/* Merkez Sayısal Gösterge */}
          <div className="mt-1 text-center">
            {showTargetOnDial && (
              <span className="font-scoreboard inline-flex items-center gap-1.5 rounded-full bg-[#EAF4B6] px-3 py-1 text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Hedef Nokta: {targetVal}
              </span>
            )}
            {!isMedium && state.phase === 'guessing' && (
              <div className="font-scoreboard text-2xl font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                {displayNeedle}
              </div>
            )}
          </div>
        </div>

        {/* İpucu Görüntüleme (Guessing / Reveal) */}
        {state.clue && (
          <div className="mt-4 rounded-2xl bg-white px-4 py-3 text-center shadow-sm dark:bg-[#200E19]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7D4B65] dark:text-[#B488A0]">
              Medyum İpucu
            </div>
            <div className="font-display mt-0.5 text-xl font-extrabold text-[#240B18] dark:text-[#FCEEF5] sm:text-2xl">
              “{state.clue}”
            </div>
          </div>
        )}
      </div>

      {/* Faz 1: Medyum İpucu Girişi */}
      {state.phase === 'medium-clue' && (
        <div className="rounded-2xl bg-[#FFF9FC] p-4 dark:bg-[#22101B]">
          {isMedium ? (
            state.clueStatus === 'pending-mod' ? (
              <div className="text-center text-sm font-bold text-[#9A4D00] dark:text-[#FCD34D]">
                İpucun moderatör onayına gönderildi, onaylanınca tahmin açılacak.
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmitClue(e)} className="space-y-3">
                <div className="text-xs font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
                  Gizli hedefin <span className="font-scoreboard text-[#C91868] dark:text-[#FF6BB0]">{state.targetForMedium}</span>! Bu noktayı anlatan 1–4 kelimelik ipucu yaz:
                </div>
                {state.clueStatus === 'rejected' && (
                  <div className="rounded-xl bg-[#FFF0F3] px-3 py-2 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]">
                    Önceki ipucu reddedildi, lütfen uygun yeni bir ipucu yaz.
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    maxLength={50}
                    value={clueDraft}
                    onChange={(e) => setClueDraft(e.target.value)}
                    placeholder="Örn: Ilık sonbahar kahvesi"
                    disabled={isAfk || busy}
                    className="candy-input min-h-[46px] flex-1 rounded-2xl px-4 text-sm font-bold text-[#240B18] dark:text-[#FCEEF5]"
                  />
                  <button
                    type="submit"
                    disabled={isAfk || busy || clueDraft.trim().length === 0}
                    className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold text-white transition hover:bg-[#B0145A] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>İpucunu Gönder</span>
                  </button>
                </div>
              </form>
            )
          ) : (
            <div className="py-2 text-center text-sm font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
              <strong>{state.mediumNickname}</strong> gizli hedef için ipucu hazırlıyor...
            </div>
          )}
        </div>
      )}

      {/* Faz 2: Tahminciler için Slider + Kilitleme */}
      {state.phase === 'guessing' && (
        <div className="rounded-2xl bg-[#FFF9FC] p-4 dark:bg-[#22101B]">
          {isMedium ? (
            <div className="py-2 text-center text-sm font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
              Diğer oyuncular ipucuna göre ibreyi ayarlıyor... ({state.guessedPlayerIds.length} kişi kilitledi)
            </div>
          ) : lockedGuess !== null ? (
            <div className="flex items-center justify-center gap-2 py-2 text-sm font-extrabold text-[#0C7A4D] dark:text-[#4ADE80]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>Tahminin {lockedGuess} olarak kilitlendi! Diğerleri bekleniyor...</span>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
                <span>Kadranı veya kaydırıcıyı sürükle:</span>
                <span className="font-scoreboard text-sm font-extrabold text-[#C91868] dark:text-[#FF6BB0]">
                  {dialValue} / 100
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={dialValue}
                disabled={isAfk || isPaused}
                onChange={(e) => setDialValue(Number(e.target.value))}
                aria-label="Dalga boyu tahmin değeri"
                className="h-4 w-full cursor-pointer accent-[#C91868]"
              />
              <button
                type="button"
                disabled={isAfk || busy || isPaused}
                onClick={() => void handleLockGuess()}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold text-white transition hover:bg-[#B0145A] active:scale-[0.98] disabled:opacity-50"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Tahminimi Kilitle ({dialValue})</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Faz 3: Reveal Sonuç Tablosu */}
      {state.reveal && (state.phase === 'reveal' || state.phase === 'finished') && (
        <div className="space-y-2.5 rounded-2xl bg-[#FFF9FC] p-4 dark:bg-[#22101B]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#5F2F48] dark:text-[#DAB5C9]">
              Tur Sonucu • Hedef: {state.reveal.target}
            </span>
            <span className="font-scoreboard rounded-full bg-[#EAF4B6] px-3 py-1 text-xs font-extrabold text-[#1A2603] dark:bg-[#2B3709] dark:text-[#DDF46E]">
              Medyum ({state.mediumNickname}): +{state.reveal.mediumPoints} puan
            </span>
          </div>
          {state.reveal.guesses.length === 0 ? (
            <p className="text-xs font-semibold text-[#7D4B65] dark:text-[#B488A0]">
              Bu turda tahmin gönderilmedi.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {state.reveal.guesses.map((g) => (
                <div
                  key={g.playerId}
                  className="flex items-center justify-between rounded-xl bg-[#FDF2F7] px-3 py-2 text-xs dark:bg-[#2B1422]"
                >
                  <div className="min-w-0">
                    <span className="font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {g.nickname}
                    </span>
                    <span className="font-scoreboard ml-2 text-[#7D4B65] dark:text-[#B488A0]">
                      ({g.value} • fark {g.distance})
                    </span>
                  </div>
                  <span
                    className={`font-scoreboard shrink-0 rounded-full px-2.5 py-0.5 font-extrabold ${
                      g.points > 0
                        ? 'bg-[#E2F7EE] text-[#0C7A4D] dark:bg-[#103827] dark:text-[#4ADE80]'
                        : 'bg-white text-[#7D4B65] dark:bg-[#200E19] dark:text-[#B488A0]'
                    }`}
                  >
                    +{g.points}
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
