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
    <div className="space-y-2 rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-[#F8F5EE]">{label}</div>
          {hint && <div className="text-[11px] text-[#B8B4AC]">{hint}</div>}
        </div>
        <span
          className={`font-scoreboard rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${
            valueSec === 0
              ? 'bg-[#22E58B]/15 text-[#22E58B]'
              : 'bg-[#F4C95D]/15 text-[#F4C95D]'
          }`}
        >
          {valueSec === 0 ? 'Mod Geçsin (Süresiz)' : `${valueSec} sn`}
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
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition ${
              valueSec === 0
                ? 'border-[#22E58B] bg-[#22E58B]/15 text-[#22E58B]'
                : 'border-[#F8F5EE]/10 bg-[#18181F] text-[#B8B4AC] hover:border-[#F8F5EE]/25'
            }`}
          >
            <InfinityIcon className="h-3.5 w-3.5" /> Mod Geçsin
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
            className={`font-scoreboard min-h-[34px] rounded-lg border px-2.5 text-xs font-bold transition ${
              valueSec === sec
                ? 'border-[#C8FF00] bg-[#C8FF00]/15 text-[#C8FF00]'
                : 'border-[#F8F5EE]/10 bg-[#18181F] text-[#B8B4AC] hover:border-[#F8F5EE]/25'
            }`}
          >
            {sec}s
          </button>
        ))}

        <div className="ml-auto flex items-center gap-1">
          <input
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
            aria-label={`${label} özel süre (sn)`}
            className="font-scoreboard min-h-[34px] w-16 rounded-lg border border-[#F8F5EE]/15 bg-[#08080A] px-2 text-center text-xs font-bold text-[#F8F5EE] focus:border-[#F4C95D] focus:outline-none"
          />
          <span className="text-[11px] font-semibold text-[#B8B4AC]">sn</span>
          {isDirty && (
            <button
              type="button"
              onClick={applyCustomDraft}
              className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg bg-[#22E58B] text-[#08080A]"
              title="Özel süreyi uygula"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface NumberStepperProps {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (val: number) => void;
}

function NumberStepperField({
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
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-3">
      <span className="text-xs font-extrabold text-[#F8F5EE]">{label}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={value <= min}
          onClick={() => {
            soundEngine.playPop();
            onCommit(Math.max(min, value - step));
          }}
          className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#F8F5EE]/15 bg-[#18181F] text-sm font-extrabold text-[#F8F5EE] disabled:opacity-35"
        >
          -
        </button>
        <input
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
          className="font-scoreboard min-h-[34px] w-16 rounded-lg border border-[#F8F5EE]/15 bg-[#08080A] px-2 text-center text-xs font-bold text-[#F4C95D] focus:border-[#F4C95D] focus:outline-none"
        />
        <span className="text-[11px] font-semibold text-[#B8B4AC]">{unit}</span>
        <button
          type="button"
          disabled={value >= max}
          onClick={() => {
            soundEngine.playPop();
            onCommit(Math.min(max, value + step));
          }}
          className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#F8F5EE]/15 bg-[#18181F] text-sm font-extrabold text-[#F8F5EE] disabled:opacity-35"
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
      onClick={() => {
        soundEngine.playPop();
        onChange(!checked);
      }}
      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
        checked
          ? 'border-[#22E58B]/40 bg-[#22E58B]/10'
          : 'border-[#F8F5EE]/10 bg-[#111115]'
      }`}
    >
      <div>
        <div className="text-xs font-extrabold text-[#F8F5EE]">{label}</div>
        <div className="text-[11px] text-[#B8B4AC]">{hint}</div>
      </div>
      <span
        className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
          checked ? 'bg-[#22E58B] text-[#08080A]' : 'bg-[#22222B] text-[#B8B4AC]'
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
            <div className="rounded-xl border border-[#F8F5EE]/10 bg-[#111115] p-3">
              <label className="mb-1.5 block text-xs font-extrabold text-[#F8F5EE]">
                Soru Kategorisi
              </label>
              <select
                value={s.category}
                onChange={(e) =>
                  update('manifest-arena', {
                    category: e.target.value as ManifestArenaCategory,
                  })
                }
                className="min-h-[38px] w-full rounded-lg border border-[#F8F5EE]/15 bg-[#08080A] px-2.5 text-xs font-bold text-[#F8F5EE]"
              >
                <option value="mixed">Karışık</option>
                <option value="music-pop">Manifest Müzik &amp; Pop Kültür</option>
                <option value="gundem-2026">2026 Gündem &amp; Yılbaşı</option>
              </select>
            </div>
            <NumberStepperField
              label="Soru Sayısı"
              unit="soru"
              value={s.rounds}
              min={1}
              max={15}
              onCommit={(rounds) => update('manifest-arena', { rounds })}
            />
            <DurationField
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
              label="Tur Sayısı"
              unit="tur"
              value={s.rounds}
              min={1}
              max={12}
              onCommit={(rounds) => update('common-mind', { rounds })}
            />
            <DurationField
              label="Cevap Yazma Süresi"
              valueSec={s.answeringDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[30, 45, 60, 90]}
              onCommit={(answeringDurationSec) => update('common-mind', { answeringDurationSec })}
            />
            <DurationField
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
              label="Tur Sayısı"
              unit="tur"
              value={s.rounds}
              min={1}
              max={12}
              onCommit={(rounds) => update('emoji-cipher', { rounds })}
            />
            <DurationField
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
              label="Tahmin Etme Süresi"
              valueSec={s.guessDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[30, 45, 60, 90]}
              onCommit={(guessDurationSec) => update('emoji-cipher', { guessDurationSec })}
            />
            <DurationField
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
              label="Soru Sayısı"
              unit="soru"
              value={s.rounds}
              min={1}
              max={15}
              onCommit={(rounds) => update('who-among-us', { rounds })}
            />
            <DurationField
              label="Oylama Süresi"
              valueSec={s.votingDurationSec}
              minSec={10}
              maxSec={300}
              allowManual
              presets={[20, 30, 45, 60]}
              onCommit={(votingDurationSec) => update('who-among-us', { votingDurationSec })}
            />
            <DurationField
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
        return (
          <div className="grid gap-2.5 md:grid-cols-2">
            <NumberStepperField
              label="Tur Sayısı"
              unit="tur"
              value={s.rounds}
              min={1}
              max={10}
              onCommit={(rounds) => update('midnight-panic', { rounds })}
            />
            <DurationField
              label="Başlangıç Bomba Süresi"
              hint="İlk oyuncuya verilen süre"
              valueSec={s.initialTurnSec}
              minSec={5}
              maxSec={60}
              allowManual={false}
              presets={[8, 10, 12, 15, 20]}
              onCommit={(initialTurnSec) => update('midnight-panic', { initialTurnSec })}
            />
            <DurationField
              label="Minimum Bomba Süresi"
              hint="Süre kısaldıkça düşebileceği en alt sınır"
              valueSec={s.minTurnSec}
              minSec={3}
              maxSec={30}
              allowManual={false}
              presets={[4, 5, 7, 10]}
              onCommit={(minTurnSec) => update('midnight-panic', { minTurnSec })}
            />
            <NumberStepperField
              label="Her Devirde Süre Azalması"
              unit="ms"
              value={s.stepDecreaseMs}
              min={0}
              max={5000}
              step={250}
              onCommit={(stepDecreaseMs) => update('midnight-panic', { stepDecreaseMs })}
            />
            <div className="md:col-span-2">
              <DurationField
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
    <div className="space-y-3 rounded-xl border border-[#F4C95D]/25 bg-[#08080A] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#F4C95D]" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#F4C95D]">
            {GAME_CATALOG[gameId].title} Ayarları
          </span>
          {isActiveGame && (
            <span className="rounded-md bg-[#22E58B]/15 px-2 py-0.5 text-[10px] font-bold text-[#22E58B]">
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
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#F8F5EE]/15 bg-[#111115] px-2.5 text-[11px] font-bold text-[#B8B4AC] transition hover:text-[#F8F5EE]"
        >
          <RotateCcw className="h-3 w-3" /> Varsayılana Dön
        </button>
      </div>

      {renderFields()}
    </div>
  );
}
