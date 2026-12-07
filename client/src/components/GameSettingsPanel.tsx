import { useEffect, useState } from 'react';
import { Check, Infinity as InfinityIcon, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  GAME_CATALOG,
  type AllGameSettings,
  type GameId,
  type ManifestArenaCategory,
  type ModActionInput,
} from '@yilbasi/shared';
import { soundEngine } from '../lib/soundEngine.js';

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
    <div className="space-y-2.5 rounded-2xl border border-[#C91868]/15 bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label htmlFor={id} className="block text-xs font-extrabold text-[#240B18]">
            {label}
          </label>
          {hint && <div className="text-[11px] font-semibold text-[#7D4B65]">{hint}</div>}
        </div>
        <span
          className={`font-scoreboard rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${
            valueSec === 0
              ? 'bg-[#D8F8EA] text-[#06472C]'
              : 'bg-[#FCE9F2] text-[#C91868]'
          }`}
        >
          {valueSec === 0 ? 'Mod Geçsin (Süresiz)' : `${valueSec} sn`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {allowManual && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onCommit(0);
            }}
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3 text-xs font-extrabold transition ${
              valueSec === 0
                ? 'border-[#0C7A4D] bg-[#D8F8EA] text-[#06472C]'
                : 'border-[#C91868]/15 bg-[#FDF0F6] text-[#5F2F48] hover:border-[#C91868]/40'
            }`}
          >
            <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" /> Mod Geçsin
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
            className={`font-scoreboard min-h-[44px] min-w-[44px] rounded-xl border px-2.5 text-xs font-extrabold transition ${
              valueSec === sec
                ? 'border-[#9FB922] bg-[#C5DF3A] text-[#1A2603]'
                : 'border-[#C91868]/15 bg-[#FDF0F6] text-[#5F2F48] hover:border-[#C91868]/40'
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
            className="font-scoreboard min-h-[44px] w-16 rounded-xl border-2 border-[#C91868]/20 bg-[#FFF9FC] px-2 text-center text-xs font-extrabold text-[#240B18] focus:border-[#C91868]"
          />
          <span className="text-[11px] font-bold text-[#5F2F48]">sn</span>
          {isDirty && (
            <button
              type="button"
              onClick={applyCustomDraft}
              aria-label="Özel süreyi uygula"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#0C7A4D] text-white"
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
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C91868]/15 bg-white p-3.5">
      <label htmlFor={id} className="text-xs font-extrabold text-[#240B18]">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`${label} azalt`}
          disabled={value <= min}
          onClick={() => {
            soundEngine.playPop();
            onCommit(Math.max(min, value - step));
          }}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] text-sm font-extrabold text-[#240B18] disabled:opacity-35"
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
          className="font-scoreboard min-h-[44px] w-16 rounded-xl border-2 border-[#C91868]/20 bg-[#FFF9FC] px-2 text-center text-xs font-extrabold text-[#C91868] focus:border-[#C91868]"
        />
        <span className="text-[11px] font-bold text-[#5F2F48]">{unit}</span>
        <button
          type="button"
          aria-label={`${label} artır`}
          disabled={value >= max}
          onClick={() => {
            soundEngine.playPop();
            onCommit(Math.min(max, value + step));
          }}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] text-sm font-extrabold text-[#240B18] disabled:opacity-35"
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
      className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
        checked
          ? 'border-[#0C7A4D]/40 bg-[#E6FAF1]'
          : 'border-[#C91868]/15 bg-white'
      }`}
    >
      <div>
        <div className="text-xs font-extrabold text-[#240B18]">{label}</div>
        <div className="text-[11px] font-semibold text-[#5F2F48]">{hint}</div>
      </div>
      <span
        className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-extrabold ${
          checked ? 'bg-[#0C7A4D] text-white' : 'bg-[#FDF0F6] text-[#5F2F48]'
        }`}
      >
        {checked ? 'AÇIK' : 'KAPALI'}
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
      case 'manifest-arena': {
        const s = allSettings['manifest-arena'];
        return (
          <div className="grid gap-2.5 md:grid-cols-2">
            <div className="rounded-2xl border border-[#C91868]/15 bg-white p-3.5">
              <label
                htmlFor="arena-category-select"
                className="mb-1.5 block text-xs font-extrabold text-[#240B18]"
              >
                Soru Kategorisi
              </label>
              <select
                id="arena-category-select"
                value={s.category}
                onChange={(e) =>
                  update('manifest-arena', {
                    category: e.target.value as ManifestArenaCategory,
                  })
                }
                className="min-h-[44px] w-full rounded-xl border-2 border-[#C91868]/20 bg-[#FFF9FC] px-2.5 text-xs font-bold text-[#240B18]"
              >
                <option value="mixed">Karışık</option>
                <option value="music-pop">Manifest Müzik &amp; Pop Kültür</option>
                <option value="gundem-2026">2026 Gündem &amp; Yılbaşı</option>
              </select>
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
              label="Soru Cevaplama Süresi"
              hint="0 seçilirse süre işlemez, moderatör açınca biter"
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
              label="Doğru Cevap & Sohbet Ekranı"
              hint="Gülmek ve muhabbet için Mod Geçsin önerilir"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[8, 15, 30]}
              onCommit={(revealDurationSec) => update('manifest-arena', { revealDurationSec })}
            />
            <div className="md:col-span-2">
              <ToggleField
                label="Herkes Cevaplayınca Cevabı Otomatik Aç"
                hint="Kapalı olursa herkes cevaplasa bile moderatörün açmasını bekler"
                checked={s.autoAdvanceOnAllDone}
                onChange={(autoAdvanceOnAllDone) =>
                  update('manifest-arena', { autoAdvanceOnAllDone })
                }
              />
            </div>
          </div>
        );
      }

      case 'who-manifested': {
        const s = allSettings['who-manifested'];
        return (
          <div className="grid gap-2.5 md:grid-cols-2">
            <DurationField
              id="wm-collect-sec"
              label="Manifest Yazma Süresi"
              hint="Herkesin 2027 dileğini yazması için süre"
              valueSec={s.collectDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[45, 60, 90, 120]}
              onCommit={(collectDurationSec) => update('who-manifested', { collectDurationSec })}
            />
            <DurationField
              id="wm-guess-sec"
              label="Kim Yazdı Tahmin Süresi"
              hint="Her manifest için oy verme süresi"
              valueSec={s.guessDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[20, 30, 45, 60]}
              onCommit={(guessDurationSec) => update('who-manifested', { guessDurationSec })}
            />
            <DurationField
              id="wm-reveal-sec"
              label="Sahibi Açıklanınca Sohbet Süresi"
              hint="Mod Geçsin seçiliyken muhabbet bitene kadar ekranda kalır"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[10, 20, 30]}
              onCommit={(revealDurationSec) => update('who-manifested', { revealDurationSec })}
            />
            <ToggleField
              label="Herkes Bitirince Otomatik Geç"
              hint="Tüm aktif oyuncular yazınca/oylayınca beklemeden ilerler"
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
          <div className="grid gap-2.5 md:grid-cols-2">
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
              label="Grup Birleştirme (İnceleme) Süresi"
              hint="Moderatör benzer cevapları rahatça birleştirsin diye Mod Geçsin önerilir"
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
              hint="Mod Geçsin seçiliyken bir sonraki tura siz geçirirsiniz"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[10, 20, 30]}
              onCommit={(revealDurationSec) => update('common-mind', { revealDurationSec })}
            />
            <div className="md:col-span-2">
              <ToggleField
                label="Herkes Cevaplayınca İncelemeye Geç"
                hint="Kapalı olursa moderatör geçene kadar cevap ekranında kalır"
                checked={s.autoAdvanceOnAllDone}
                onChange={(autoAdvanceOnAllDone) =>
                  update('common-mind', { autoAdvanceOnAllDone })
                }
              />
            </div>
          </div>
        );
      }

      case 'emoji-cipher': {
        const s = allSettings['emoji-cipher'];
        return (
          <div className="grid gap-2.5 md:grid-cols-2">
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
              label="Anlatıcı Emoji Seçme Süresi"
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
              label="Tahmin Etme Süresi"
              valueSec={s.guessDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[30, 45, 60, 90]}
              onCommit={(guessDurationSec) => update('emoji-cipher', { guessDurationSec })}
            />
            <DurationField
              id="ec-reveal-sec"
              label="Cevap Açıklama & Sohbet Süresi"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[10, 20, 30]}
              onCommit={(revealDurationSec) => update('emoji-cipher', { revealDurationSec })}
            />
            <div className="md:col-span-2">
              <ToggleField
                label="Herkes Bilince Cevabı Otomatik Aç"
                hint="Kapalı olursa moderatör açıncaya kadar bekler"
                checked={s.autoAdvanceOnAllDone}
                onChange={(autoAdvanceOnAllDone) =>
                  update('emoji-cipher', { autoAdvanceOnAllDone })
                }
              />
            </div>
          </div>
        );
      }

      case 'who-among-us': {
        const s = allSettings['who-among-us'];
        return (
          <div className="grid gap-2.5 md:grid-cols-2">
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
              label="Sonuç & Dedikodu Süresi"
              hint="Oylar açıldıktan sonra gülüp eğlenmek için Mod Geçsin önerilir"
              valueSec={s.revealDurationSec}
              minSec={5}
              maxSec={180}
              allowManual
              presets={[10, 20, 30]}
              onCommit={(revealDurationSec) => update('who-among-us', { revealDurationSec })}
            />
            <ToggleField
              label="Herkes Oy Verince Sonucu Aç"
              hint="Kapalı olursa moderatör geçene kadar beklenir"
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
          <div className="grid gap-2.5 md:grid-cols-2">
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
              hint="İlk oyuncuya verilen süre"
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
              hint="Başlangıç süresini aşmamalıdır"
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
                className="rounded-xl border border-[#C81E3D]/40 bg-[#FFF0F3] px-3 py-2 text-xs font-bold text-[#9F1239] md:col-span-2"
              >
                Minimum süre başlangıç süresinden büyük olamaz; değer eşitlendi.
              </div>
            )}
            <div className="md:col-span-2">
              <DurationField
                id="mp-round-over-sec"
                label="Tur Sonu Kazananlar & Sohbet Süresi"
                hint="Bomba patladıktan sonra sonraki tura geçmeden bekleme"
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
          </div>
        );
      }
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#C91868]/18 bg-[#FCE9F2] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#C91868]" aria-hidden="true" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#C91868]">
            {GAME_CATALOG[gameId].title} Ayarları
          </span>
          {isActiveGame && (
            <span className="rounded-lg bg-[#D8F8EA] px-2 py-0.5 text-[10px] font-extrabold text-[#06472C]">
              Şu An Aktif
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playPop();
            void onModAction({ kind: 'reset-game-settings', gameId });
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C91868]/20 bg-white px-3 text-[11px] font-extrabold text-[#5F2F48] transition hover:text-[#240B18]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Varsayılana Dön
        </button>
      </div>

      {renderFields()}
    </div>
  );
}
