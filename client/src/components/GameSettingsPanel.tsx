import { useEffect, useState } from 'react';
import { Check, Infinity as InfinityIcon, RotateCcw } from 'lucide-react';
import {
  GAME_CATALOG,
  type AllGameSettings,
  type GameId,
  type ManifestArenaCategory,
  type ManifestQuizOrderMode,
  type ManifestQuizQuestionCount,
  type ModActionInput,
} from '@yilbasi/shared';
import { soundEngine } from '../lib/soundEngine.js';
import { Select } from './ui/Select.js';

interface GameSettingsPanelProps {
  gameId: GameId;
  allSettings: AllGameSettings;
  isActiveGame?: boolean;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

interface DurationFieldProps {
  id: string;
  label: string;
  hint?: string;
  valueSec: number;
  minSec: number;
  maxSec: number;
  allowManual: boolean;
  presets: number[];
  onCommit: (nextSec: number) => void;
}

function DurationField({
  id,
  label,
  hint,
  valueSec,
  minSec,
  maxSec,
  allowManual,
  presets,
  onCommit,
}: DurationFieldProps) {
  const [draft, setDraft] = useState(String(valueSec));

  useEffect(() => {
    setDraft(String(valueSec));
  }, [valueSec]);

  const applyCustomDraft = () => {
    const parsed = Math.round(Number(draft));
    if (!Number.isFinite(parsed)) {
      setDraft(String(valueSec));
      return;
    }
    if (allowManual && parsed <= 0) {
      onCommit(0);
      return;
    }
    const clamped = Math.max(minSec, Math.min(maxSec, parsed));
    setDraft(String(clamped));
    if (clamped !== valueSec) {
      onCommit(clamped);
    }
  };

  const isDirty = draft !== String(valueSec);

  return (
    <div className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label htmlFor={id} className="block text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            {label}
          </label>
          {hint && <div className="text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">{hint}</div>}
        </div>
        <span
          className={`font-scoreboard rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
            valueSec === 0
              ? 'bg-[#DDF6EB] text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
              : 'bg-white text-[#C91868] dark:bg-[#200E19] dark:text-[#FF6BB0]'
          }`}
        >
          {valueSec === 0 ? 'Süresiz' : `${valueSec} sn`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {allowManual && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onCommit(0);
            }}
            className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-extrabold transition ${
              valueSec === 0
                ? 'bg-[#0C7A4D] text-white'
                : 'bg-white text-[#5F2F48] hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]'
            }`}
          >
            <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" /> Süresiz
          </button>
        )}

        {presets.map((sec) => (
          <button
            key={sec}
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onCommit(sec);
            }}
            className={`font-scoreboard min-h-[40px] min-w-[44px] rounded-xl px-2.5 text-xs font-extrabold transition ${
              valueSec === sec
                ? 'bg-[#C5DF3A] text-[#1A2603]'
                : 'bg-white text-[#5F2F48] hover:bg-[#FCE2EE] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]'
            }`}
          >
            {sec}s
          </button>
        ))}

        <div className="ml-auto flex items-center gap-1.5">
          <input
            id={id}
            type="number"
            min={allowManual ? 0 : minSec}
            max={maxSec}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={applyCustomDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyCustomDraft();
              }
            }}
            className="font-scoreboard min-h-[40px] w-16 rounded-xl bg-white px-2 text-center text-xs font-extrabold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
          />
          <span className="text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">sn</span>
          {isDirty && (
            <button
              type="button"
              onClick={applyCustomDraft}
              aria-label="Özel süreyi uygula"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-[#0C7A4D] text-white"
              title="Özel süreyi uygula"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface NumberStepperProps {
  id: string;
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (val: number) => void;
}

function NumberStepperField({
  id,
  label,
  unit,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: NumberStepperProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const applyDraft = () => {
    const parsed = Math.round(Number(draft));
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setDraft(String(clamped));
    if (clamped !== value) {
      onCommit(clamped);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
      <label htmlFor={id} className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`${label} azalt`}
          disabled={value <= min}
          onClick={() => {
            soundEngine.playPop();
            onCommit(Math.max(min, value - step));
          }}
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white text-sm font-extrabold text-[#240B18] disabled:opacity-35 dark:bg-[#200E19] dark:text-[#FCEEF5]"
        >
          -
        </button>
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={applyDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              applyDraft();
            }
          }}
          className="font-scoreboard min-h-[40px] w-16 rounded-xl bg-white px-2 text-center text-xs font-extrabold text-[#C91868] dark:bg-[#200E19] dark:text-[#FF6BB0]"
        />
        <span className="text-[11px] font-bold text-[#7D4B65] dark:text-[#B488A0]">{unit}</span>
        <button
          type="button"
          aria-label={`${label} artır`}
          disabled={value >= max}
          onClick={() => {
            soundEngine.playPop();
            onCommit(Math.min(max, value + step));
          }}
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white text-sm font-extrabold text-[#240B18] disabled:opacity-35 dark:bg-[#200E19] dark:text-[#FCEEF5]"
        >
          +
        </button>
      </div>
    </div>
  );
}

interface ToggleFieldProps {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleField({ label, hint, checked, onChange }: ToggleFieldProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        soundEngine.playPop();
        onChange(!checked);
      }}
      className="flex min-h-[48px] w-full items-center justify-between gap-3 py-3 text-left last:pb-0"
    >
      <div>
        <div className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">{label}</div>
        <div className="text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">{hint}</div>
      </div>
      <span
        className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
          checked
            ? 'bg-[#0C7A4D] text-white'
            : 'bg-white text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]'
        }`}
      >
        {checked ? 'Açık' : 'Kapalı'}
      </span>
    </button>
  );
}

export function GameSettingsPanel({
  gameId,
  allSettings,
  isActiveGame,
  onModAction,
}: GameSettingsPanelProps) {
  const update = <K extends GameId>(gid: K, patch: Partial<AllGameSettings[K]>) => {
    void onModAction({
      kind: 'update-game-settings',
      payload: { gameId: gid, settings: patch } as Extract<
        ModActionInput,
        { kind: 'update-game-settings' }
      >['payload'],
    });
  };

  const renderFields = () => {
    switch (gameId) {
      case 'manifest-quiz': {
        const s = allSettings['manifest-quiz'];
        return (
          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/15">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <label
                htmlFor="quiz-count-select"
                className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]"
              >
                Soru Sayısı
              </label>
              <Select
                id="quiz-count-select"
                value={String(s.questionCount)}
                onChange={(e) =>
                  update('manifest-quiz', {
                    questionCount: Number(e.target.value) as ManifestQuizQuestionCount,
                  })
                }
                className="min-h-[40px] rounded-xl bg-white pl-3 text-xs font-bold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
              >
                <option value="10">10 Soru (Hızlı)</option>
                <option value="15">15 Soru (Standart)</option>
                <option value="25">25 Soru (Tam Maraton)</option>
              </Select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <label
                htmlFor="quiz-order-select"
                className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]"
              >
                Soru Akışı
              </label>
              <Select
                id="quiz-order-select"
                value={s.orderMode}
                onChange={(e) =>
                  update('manifest-quiz', {
                    orderMode: e.target.value as ManifestQuizOrderMode,
                  })
                }
                className="min-h-[40px] rounded-xl bg-white pl-3 text-xs font-bold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
              >
                <option value="progressive">Kolay → Orta → Zor</option>
                <option value="shuffled">Karışık</option>
              </Select>
            </div>
            <DurationField
              id="quiz-question-sec"
              label="Soru Süresi"
              valueSec={s.questionDurationSec}
              minSec={5}
              maxSec={300}
              allowManual
              presets={[10, 15, 20, 30]}
              onCommit={(questionDurationSec) =>
                update('manifest-quiz', { questionDurationSec })
              }
            />
            <DurationField
              id="quiz-reveal-sec"
              label="Biliyor Muydun? Süresi"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[5, 6, 10, 15]}
              onCommit={(revealDurationSec) => update('manifest-quiz', { revealDurationSec })}
            />
            <ToggleField
              label="Herkes Cevaplayınca Cevabı Otomatik Aç"
              hint="Kapalı olursa moderatörün açmasını bekler"
              checked={s.autoAdvanceOnAllDone}
              onChange={(autoAdvanceOnAllDone) =>
                update('manifest-quiz', { autoAdvanceOnAllDone })
              }
            />
          </div>
        );
      }

      case 'manifest-arena': {
        const s = allSettings['manifest-arena'];
        return (
          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/15">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <label
                htmlFor="arena-category-select"
                className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]"
              >
                Soru Kategorisi
              </label>
              <Select
                id="arena-category-select"
                value={s.category}
                onChange={(e) =>
                  update('manifest-arena', {
                    category: e.target.value as ManifestArenaCategory,
                  })
                }
                className="min-h-[40px] rounded-xl bg-white pl-3 text-xs font-bold text-[#240B18] dark:bg-[#200E19] dark:text-[#FCEEF5]"
              >
                <option value="mixed">Karışık</option>
                <option value="music-pop">Müzik &amp; Pop Kültür</option>
                <option value="gundem-2026">2026 Gündem &amp; Yılbaşı</option>
              </Select>
            </div>
            <NumberStepperField
              id="arena-rounds"
              label="Soru Sayısı"
              unit="soru"
              value={s.rounds}
              min={1}
              max={15}
              onCommit={(rounds) => update('manifest-arena', { rounds })}
            />
            <DurationField
              id="arena-question-sec"
              label="Cevaplama Süresi"
              valueSec={s.questionDurationSec}
              minSec={5}
              maxSec={300}
              allowManual
              presets={[15, 25, 45, 60]}
              onCommit={(questionDurationSec) =>
                update('manifest-arena', { questionDurationSec })
              }
            />
            <DurationField
              id="arena-reveal-sec"
              label="Doğru Cevap & Sohbet Süresi"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[8, 15, 30]}
              onCommit={(revealDurationSec) => update('manifest-arena', { revealDurationSec })}
            />
            <ToggleField
              label="Herkes Cevaplayınca Cevabı Otomatik Aç"
              hint="Kapalı olursa moderatörün açmasını bekler"
              checked={s.autoAdvanceOnAllDone}
              onChange={(autoAdvanceOnAllDone) =>
                update('manifest-arena', { autoAdvanceOnAllDone })
              }
            />
          </div>
        );
      }

      case 'who-manifested': {
        const s = allSettings['who-manifested'];
        return (
          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/15">
            <DurationField
              id="wm-collect-sec"
              label="Dilek Yazma Süresi"
              valueSec={s.collectDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[45, 60, 90, 120]}
              onCommit={(collectDurationSec) => update('who-manifested', { collectDurationSec })}
            />
            <DurationField
              id="wm-guess-sec"
              label="Tahmin Süresi"
              valueSec={s.guessDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[20, 30, 45, 60]}
              onCommit={(guessDurationSec) => update('who-manifested', { guessDurationSec })}
            />
            <DurationField
              id="wm-reveal-sec"
              label="Sahibi Açıklanınca Sohbet"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[10, 20, 30]}
              onCommit={(revealDurationSec) => update('who-manifested', { revealDurationSec })}
            />
            <ToggleField
              label="Herkes Bitirince Otomatik Geç"
              hint="Tüm oyuncular yazınca/oylayınca ilerler"
              checked={s.autoAdvanceOnAllDone}
              onChange={(autoAdvanceOnAllDone) =>
                update('who-manifested', { autoAdvanceOnAllDone })
              }
            />
          </div>
        );
      }

      case 'common-mind': {
        const s = allSettings['common-mind'];
        return (
          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/15">
            <NumberStepperField
              id="cm-rounds"
              label="Tur Sayısı"
              unit="tur"
              value={s.rounds}
              min={1}
              max={12}
              onCommit={(rounds) => update('common-mind', { rounds })}
            />
            <DurationField
              id="cm-answer-sec"
              label="Cevap Yazma Süresi"
              valueSec={s.answeringDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[30, 45, 60, 90]}
              onCommit={(answeringDurationSec) => update('common-mind', { answeringDurationSec })}
            />
            <DurationField
              id="cm-review-sec"
              label="Grup Birleştirme Süresi"
              valueSec={s.reviewDurationSec}
              minSec={5}
              maxSec={300}
              allowManual
              presets={[20, 30, 45]}
              onCommit={(reviewDurationSec) => update('common-mind', { reviewDurationSec })}
            />
            <DurationField
              id="cm-reveal-sec"
              label="Sonuç & Sohbet Süresi"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[10, 20, 30]}
              onCommit={(revealDurationSec) => update('common-mind', { revealDurationSec })}
            />
            <ToggleField
              label="Herkes Cevaplayınca İncelemeye Geç"
              hint="Kapalı olursa moderatör geçene kadar bekler"
              checked={s.autoAdvanceOnAllDone}
              onChange={(autoAdvanceOnAllDone) =>
                update('common-mind', { autoAdvanceOnAllDone })
              }
            />
          </div>
        );
      }

      case 'emoji-cipher': {
        const s = allSettings['emoji-cipher'];
        return (
          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/15">
            <NumberStepperField
              id="ec-rounds"
              label="Tur Sayısı"
              unit="tur"
              value={s.rounds}
              min={1}
              max={12}
              onCommit={(rounds) => update('emoji-cipher', { rounds })}
            />
            <DurationField
              id="ec-pick-sec"
              label="Emoji Seçme Süresi"
              valueSec={s.pickEmojisDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[30, 45, 60, 90]}
              onCommit={(pickEmojisDurationSec) =>
                update('emoji-cipher', { pickEmojisDurationSec })
              }
            />
            <DurationField
              id="ec-guess-sec"
              label="Tahmin Süresi"
              valueSec={s.guessDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[30, 45, 60, 90]}
              onCommit={(guessDurationSec) => update('emoji-cipher', { guessDurationSec })}
            />
            <DurationField
              id="ec-reveal-sec"
              label="Cevap Açıklama & Sohbet"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[10, 20, 30]}
              onCommit={(revealDurationSec) => update('emoji-cipher', { revealDurationSec })}
            />
            <ToggleField
              label="Herkes Bilince Cevabı Otomatik Aç"
              hint="Kapalı olursa moderatör açıncaya kadar bekler"
              checked={s.autoAdvanceOnAllDone}
              onChange={(autoAdvanceOnAllDone) =>
                update('emoji-cipher', { autoAdvanceOnAllDone })
              }
            />
          </div>
        );
      }

      case 'who-among-us': {
        const s = allSettings['who-among-us'];
        return (
          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/15">
            <NumberStepperField
              id="wau-rounds"
              label="Soru Sayısı"
              unit="soru"
              value={s.rounds}
              min={1}
              max={15}
              onCommit={(rounds) => update('who-among-us', { rounds })}
            />
            <DurationField
              id="wau-vote-sec"
              label="Oylama Süresi"
              valueSec={s.votingDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[20, 30, 45, 60]}
              onCommit={(votingDurationSec) => update('who-among-us', { votingDurationSec })}
            />
            <DurationField
              id="wau-reveal-sec"
              label="Sonuç & Sohbet Süresi"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[10, 20, 30]}
              onCommit={(revealDurationSec) => update('who-among-us', { revealDurationSec })}
            />
            <ToggleField
              label="Herkes Oy Verince Sonucu Aç"
              hint="Kapalı olursa moderatör geçene kadar bekler"
              checked={s.autoAdvanceOnAllDone}
              onChange={(autoAdvanceOnAllDone) =>
                update('who-among-us', { autoAdvanceOnAllDone })
              }
            />
          </div>
        );
      }

      case 'midnight-panic': {
        const s = allSettings['midnight-panic'];
        const invalidRange = s.minTurnSec > s.initialTurnSec;
        return (
          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/15">
            <NumberStepperField
              id="mp-rounds"
              label="Tur Sayısı"
              unit="tur"
              value={s.rounds}
              min={1}
              max={10}
              onCommit={(rounds) => update('midnight-panic', { rounds })}
            />
            <DurationField
              id="mp-init-sec"
              label="Başlangıç Bomba Süresi"
              valueSec={s.initialTurnSec}
              minSec={5}
              maxSec={60}
              allowManual={false}
              presets={[8, 10, 12, 15, 20]}
              onCommit={(initialTurnSec) => {
                const patch: Partial<AllGameSettings['midnight-panic']> = { initialTurnSec };
                if (s.minTurnSec > initialTurnSec) {
                  patch.minTurnSec = Math.max(3, initialTurnSec);
                }
                update('midnight-panic', patch);
              }}
            />
            <DurationField
              id="mp-min-sec"
              label="Minimum Bomba Süresi"
              valueSec={s.minTurnSec}
              minSec={3}
              maxSec={Math.min(30, s.initialTurnSec)}
              allowManual={false}
              presets={[4, 5, 7, 10].filter((v) => v <= s.initialTurnSec)}
              onCommit={(minTurnSec) =>
                update('midnight-panic', { minTurnSec: Math.min(minTurnSec, s.initialTurnSec) })
              }
            />
            <NumberStepperField
              id="mp-step-ms"
              label="Her Devirde Süre Azalması"
              unit="ms"
              value={s.stepDecreaseMs}
              min={0}
              max={5000}
              step={250}
              onCommit={(stepDecreaseMs) => update('midnight-panic', { stepDecreaseMs })}
            />
            {invalidRange && (
              <div
                role="alert"
                className="rounded-xl bg-[#FFF0F3] px-3 py-2 text-xs font-bold text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]"
              >
                Minimum süre başlangıç süresinden büyük olamaz; değer eşitlendi.
              </div>
            )}
            <DurationField
              id="mp-round-over-sec"
              label="Tur Sonu Sohbet Süresi"
              valueSec={s.roundOverDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[8, 15, 30]}
              onCommit={(roundOverDurationSec) =>
                update('midnight-panic', { roundOverDurationSec })
              }
            />
          </div>
        );
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#C91868] dark:text-[#FF6BB0]">
            {GAME_CATALOG[gameId].title} Ayarları
          </span>
          {isActiveGame && (
            <span className="rounded-full bg-[#DDF6EB] px-2.5 py-0.5 text-[10px] font-extrabold text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]">
              Aktif
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            void onModAction({ kind: 'reset-game-settings', gameId });
          }}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white px-3 text-[11px] font-extrabold text-[#5F2F48] transition hover:text-[#240B18] dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Sıfırla
        </button>
      </div>

      {renderFields()}
    </div>
  );
}
