import { useEffect, useState } from 'react';
import { Check, Infinity as InfinityIcon, RotateCcw } from 'lucide-react';
import {
  GAME_CATALOG,
  type AllGameSettings,
  type GameId,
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
          <label
            htmlFor={id}
            className="block text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]"
          >
            {label}
          </label>
          {hint && (
            <div className="text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">{hint}</div>
          )}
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
              onCommit={(questionDurationSec) => update('manifest-quiz', { questionDurationSec })}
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
              onChange={(autoAdvanceOnAllDone) => update('manifest-quiz', { autoAdvanceOnAllDone })}
            />
          </div>
        );
      }

      default: {
        const s = allSettings[gameId];
        return (
          <div className="divide-y divide-[#C91868]/10 dark:divide-[#FF6BB0]/15">
            <NumberStepperField
              id="arena-rounds"
              label="Tur Sayısı"
              unit="tur"
              value={s.rounds}
              min={1}
              max={10}
              onCommit={(rounds) => update(gameId, { rounds })}
            />
            <DurationField
              id="arena-question-sec"
              label={
                gameId === 'tombala'
                  ? 'Taş Çekme Aralığı'
                  : gameId === 'onu'
                    ? 'Hamle Süresi'
                    : gameId === 'vampir'
                      ? 'Gece ve Gündüz Süresi'
                      : 'Yazma Süresi'
              }
              valueSec={s.questionDurationSec}
              minSec={5}
              maxSec={300}
              allowManual
              presets={[15, 25, 45, 60]}
              onCommit={(questionDurationSec) => update(gameId, { questionDurationSec })}
            />
            <DurationField
              id="arena-reveal-sec"
              label="Sonuç Süresi"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[8, 15, 30]}
              onCommit={(revealDurationSec) => update(gameId, { revealDurationSec })}
            />
            {(gameId === 'isim' || gameId === 'vampir') && (
              <ToggleField
                label="Herkes seçince otomatik ilerle"
                hint="Kapalıysa süre sonunu veya moderatörü bekler"
                checked={s.autoAdvanceOnAllDone}
                onChange={(autoAdvanceOnAllDone) => update(gameId, { autoAdvanceOnAllDone })}
              />
            )}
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
