import { useState, type FormEvent } from 'react';
import {
  Activity,
  Ban,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Dices,
  Eye,
  EyeOff,
  Gauge,
  KeyRound,
  Lock,
  MessageSquareWarning,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type {
  BanRecordPublic,
  ModActionInput,
  RoomPublicState,
  SecuritySettings,
} from '@yilbasi/shared';
import { soundEngine } from '../lib/soundEngine.js';
import { Select } from './ui/Select.js';

interface SecurityPanelProps {
  roomState: RoomPublicState;
  serverNow: number;
  onModAction: (action: ModActionInput) => Promise<unknown>;
}

function ToggleChip({
  checked,
  label,
  hint,
  onToggle,
  activeTone = 'emerald',
}: {
  checked: boolean;
  label: string;
  hint?: string;
  onToggle: () => void;
  activeTone?: 'emerald' | 'pink' | 'lime' | 'amber';
}) {
  const activeStyle =
    activeTone === 'emerald'
      ? 'border-[#0C7A4D] bg-[#D8F8EA] text-[#06472C] dark:border-[#34D399]/50 dark:bg-[#0D3826] dark:text-[#6EE7B7]'
      : activeTone === 'lime'
        ? 'border-[#9FB922] bg-[#C5DF3A] text-[#1A2603]'
        : activeTone === 'amber'
          ? 'border-[#B45309] bg-[#FFF8EB] text-[#78350F] dark:border-[#FBBF24]/50 dark:bg-[#3B2609] dark:text-[#FCD34D]'
          : 'border-[#C91868] bg-[#FCE9F2] text-[#C91868] dark:border-[#FF6BB0]/50 dark:bg-[#3B1A2D] dark:text-[#FF6BB0]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        soundEngine.playPop();
        onToggle();
      }}
      className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
        checked
          ? activeStyle
          : 'border-[#C91868]/18 bg-white text-[#5F2F48] hover:border-[#C91868]/40 dark:border-[#FF6BB0]/20 dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:border-[#FF6BB0]/45'
      }`}
    >
      <div className="min-w-0">
        <div className="text-xs font-extrabold leading-tight">{label}</div>
        {hint && <div className="mt-0.5 text-[11px] font-semibold leading-snug opacity-80">{hint}</div>}
      </div>
      <span
        className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
          checked
            ? 'bg-white/80 text-current dark:bg-black/25'
            : 'bg-[#FDF0F6] text-[#7D4B65] dark:bg-[#2B1422] dark:text-[#B488A0]'
        }`}
      >
        {checked ? 'AÇIK' : 'KAPALI'}
      </span>
    </button>
  );
}

function formatBanExpiry(ban: BanRecordPublic, now: number): string {
  if (ban.expiresAt === null) return 'Kalıcı';
  const remainingSec = Math.max(0, Math.ceil((ban.expiresAt - now) / 1000));
  if (remainingSec === 0) return 'Süresi doldu';
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${mins}dk ${String(secs).padStart(2, '0')}sn`;
}

function formatBanScope(scope: BanRecordPublic['scope']): string {
  if (scope === 'device') return 'Sadece Cihaz';
  if (scope === 'ip') return 'Sadece İnternet (IP)';
  return 'Cihaz + İnternet (IP)';
}

function formatTimeShort(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export function BannedPlayersSection({
  activeBans,
  serverNow,
  onModAction,
  defaultBanScope,
  onChangeDefaultBanScope,
}: {
  activeBans: BanRecordPublic[];
  serverNow: number;
  onModAction: (action: ModActionInput) => Promise<unknown>;
  defaultBanScope?: SecuritySettings['defaultBanScope'];
  onChangeDefaultBanScope?: (scope: SecuritySettings['defaultBanScope']) => void;
}) {
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  return (
    <section className="space-y-3 rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
      <div>
        <div className="flex items-center gap-2">
          <Ban className="h-4 w-4 text-[#C81E3D] dark:text-[#FB7185]" aria-hidden="true" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
            Engellenen Kişiler ({activeBans.length})
          </h3>
        </div>
        <p className="mt-0.5 text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
          Engellenen kişilerin engelini buradan tek tıkla kaldırabilirsin.
        </p>
      </div>

      {(onChangeDefaultBanScope || activeBans.length > 0) && (
        <div className="space-y-2 rounded-xl border border-[#C91868]/12 bg-white p-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
          {onChangeDefaultBanScope && defaultBanScope && (
            <>
              <label
                htmlFor="sec-default-ban-scope"
                className="block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
              >
                Varsayılan Engelleme Türü
              </label>
              <Select
                id="sec-default-ban-scope"
                wrapperClassName="w-full"
                iconClassName="text-[#C91868] dark:text-[#FF6BB0]"
                value={defaultBanScope}
                onChange={(e) =>
                  onChangeDefaultBanScope(e.target.value as SecuritySettings['defaultBanScope'])
                }
                className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#C91868] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FF6BB0]"
              >
                <option value="device">Sadece Cihaz (Aynı Wi-Fi&apos;daki diğerlerini etkilemez)</option>
                <option value="ip-and-device">Cihaz + İnternet (IP Adresi)</option>
              </Select>
            </>
          )}

          {activeBans.length > 0 &&
            (confirmClearAll ? (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-bold text-[#240B18] dark:text-[#FCEEF5]">
                  Tüm engeller kaldırılsın mı?
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClearAll(false);
                      soundEngine.playChime();
                      void onModAction({ kind: 'clear-all-bans' });
                    }}
                    className="min-h-[36px] rounded-lg bg-[#C81E3D] px-3 text-xs font-extrabold text-white"
                  >
                    Evet, Kaldır
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="min-h-[36px] rounded-lg bg-[#FDF2F7] px-2.5 text-xs font-bold text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]"
                  >
                    İptal
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#C81E3D]/30 bg-[#FFF0F3] px-3 text-xs font-extrabold text-[#C81E3D] transition hover:brightness-95 dark:border-[#FB7185]/35 dark:bg-[#43121E] dark:text-[#FDA4AF]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tüm Engelleri Temizle</span>
              </button>
            ))}
        </div>
      )}

      {activeBans.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#0C7A4D]/25 bg-[#E6FAF1] px-3.5 py-3 text-xs font-bold text-[#06472C] dark:border-[#34D399]/30 dark:bg-[#0D3826] dark:text-[#6EE7B7]">
          <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Şu anda engellenmiş kimse yok.</span>
        </div>
      ) : (
        <div className="space-y-2">
          {activeBans.map((ban) => (
            <div
              key={ban.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C91868]/15 bg-white px-3 py-2.5 dark:border-[#FF6BB0]/18 dark:bg-[#200E19]"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                    {ban.nickname ? ban.nickname : 'İsimsiz / Bağlantı'}
                  </span>
                  <span className="rounded-md bg-[#FCE9F2] px-2 py-0.5 text-[10px] font-extrabold text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
                    {formatBanScope(ban.scope)}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                      ban.expiresAt === null
                        ? 'bg-[#FFF0F3] text-[#C81E3D] dark:bg-[#43121E] dark:text-[#FDA4AF]'
                        : 'bg-[#FFF8EB] text-[#78350F] dark:bg-[#3B2609] dark:text-[#FCD34D]'
                    }`}
                  >
                    {formatBanExpiry(ban, serverNow)}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                  {ban.reason}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playChime();
                  void onModAction({ kind: 'unban-record', banId: ban.id });
                }}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-[#0C7A4D]/35 bg-[#E6FAF1] px-2.5 text-xs font-extrabold text-[#06472C] transition hover:brightness-95 dark:border-[#34D399]/35 dark:bg-[#0D3826] dark:text-[#6EE7B7]"
              >
                <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Engeli Kaldır</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function SecurityPanel({ roomState, serverNow, onModAction }: SecurityPanelProps) {
  const mod = roomState.mod;
  const [newWord, setNewWord] = useState('');
  const [newPin, setNewPin] = useState('');
  const [entryPinDraft, setEntryPinDraft] = useState('');
  const [entryPinCopied, setEntryPinCopied] = useState(false);
  const [entryPinHidden, setEntryPinHidden] = useState(false);
  const [confirmResetSec, setConfirmResetSec] = useState(false);
  const [showAuditLogs, setShowAuditLogs] = useState(false);

  if (!mod?.authenticated) return null;

  const sec = mod.securitySettings;
  const activeBans = mod.activeBans ?? [];
  const auditLogs = mod.auditLogs ?? [];

  const patchSecurity = (patch: Partial<SecuritySettings>) => {
    void onModAction({
      kind: 'update-security-settings',
      settings: patch,
    });
  };

  const handleAddBlockedWord = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newWord.trim();
    if (!cleaned) return;
    if (sec.customBlockedWords.some((w) => w.toLocaleLowerCase('tr-TR') === cleaned.toLocaleLowerCase('tr-TR'))) {
      setNewWord('');
      return;
    }
    soundEngine.playPop();
    patchSecurity({
      customBlockedWords: [...sec.customBlockedWords, cleaned],
    });
    setNewWord('');
  };

  const handleRemoveBlockedWord = (word: string) => {
    soundEngine.playPop();
    patchSecurity({
      customBlockedWords: sec.customBlockedWords.filter((w) => w !== word),
    });
  };

  const handleChangePin = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newPin.trim();
    if (trimmed.length < 4) return;
    soundEngine.playChime();
    void onModAction({ kind: 'change-moderator-pin', newPin: trimmed });
    setNewPin('');
  };

  const handleSaveEntryPin = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = entryPinDraft.trim();
    if (trimmed.length < 2 || trimmed.length > 32) return;
    soundEngine.playChime();
    void onModAction({ kind: 'set-entry-pin', entryPin: trimmed, enabled: true });
    setEntryPinDraft('');
  };

  const handleGenerateRandomEntryPin = () => {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    soundEngine.playChime();
    void onModAction({ kind: 'set-entry-pin', entryPin: code, enabled: true });
  };

  const handleCopyEntryPin = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(mod.entryPin);
        soundEngine.playChime();
        setEntryPinCopied(true);
        setTimeout(() => setEntryPinCopied(false), 2000);
      }
    } catch {
      soundEngine.playWrong();
    }
  };

  return (
    <div className="space-y-4">
      {/* Üst Özet & Sıfırlama Şeridi */}
      <div className="space-y-2.5 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-3.5 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            <ShieldCheck className="h-4 w-4 text-[#0C7A4D] dark:text-[#34D399]" aria-hidden="true" />
            Güvenlik Durumu
          </span>

          {confirmResetSec ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmResetSec(false);
                  soundEngine.playPop();
                  void onModAction({ kind: 'reset-security-settings' });
                }}
                className="min-h-[34px] rounded-lg bg-[#C81E3D] px-2.5 text-[11px] font-extrabold text-white"
              >
                Evet, Sıfırla
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetSec(false)}
                className="min-h-[34px] rounded-lg bg-white px-2.5 text-[11px] font-bold text-[#5F2F48] dark:bg-[#200E19] dark:text-[#DAB5C9]"
              >
                İptal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmResetSec(true)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#C91868]/20 bg-white px-2.5 text-[11px] font-extrabold text-[#5F2F48] transition hover:border-[#C91868] hover:text-[#240B18] dark:border-[#FF6BB0]/25 dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:border-[#FF6BB0] dark:hover:text-[#FCEEF5]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Varsayılana Dön</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px] font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
          <div className="rounded-xl bg-white/85 px-2.5 py-2 dark:bg-[#200E19]/85">
            Engellenen Kişi: <strong className="font-scoreboard text-[#C81E3D] dark:text-[#FB7185]">{activeBans.length}</strong>
          </div>
          <div className="rounded-xl bg-white/85 px-2.5 py-2 dark:bg-[#200E19]/85">
            Kilitli Şifre Denemesi: <strong className="font-scoreboard text-[#B45309] dark:text-[#FBBF24]">{mod.bruteForceLockedCount}</strong>
          </div>
          <div className="rounded-xl bg-white/85 px-2.5 py-2 dark:bg-[#200E19]/85">
            Hız Sınırı: <strong className="font-scoreboard text-[#240B18] dark:text-[#FCEEF5]">{sec.rateLimitEnabled ? `${sec.rateLimitMaxPerSec}/sn` : 'Kapalı'}</strong>
          </div>
          <div className="rounded-xl bg-white/85 px-2.5 py-2 dark:bg-[#200E19]/85">
            Aynı İnternet Sınırı: <strong className="font-scoreboard text-[#240B18] dark:text-[#FCEEF5]">{sec.maxConnectionsPerIp} kişi</strong>
          </div>
        </div>
      </div>

      {/* Test Modu (Botlu & Botsuz) */}
      <section className="space-y-3 rounded-2xl border border-[#E9D8F8] bg-[#F8F3FF] p-4 dark:border-[#3D2459] dark:bg-[#221333]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#7C3AED] dark:text-[#C4B5FD]" aria-hidden="true" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4C1D95] dark:text-[#DDD6FE]">
              Test Modu (Bot: {mod.botCount}/12 • Koltuk: {mod.testSeatCount}/12)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({
                kind: 'toggle-bot-auto-answer',
                enabled: !mod.botsAutoAnswer,
              });
            }}
            className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-extrabold transition ${
              mod.botsAutoAnswer
                ? 'bg-[#0C7A4D] text-white'
                : 'bg-white text-[#5F2F48] dark:bg-[#2B1422] dark:text-[#DAB5C9]'
            }`}
          >
            {mod.botsAutoAnswer ? 'Bot Oto-Cevap: Açık' : 'Bot Oto-Cevap: Kapalı'}
          </button>
        </div>

        {/* Botlu Test */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-[#5B21B6]/80 dark:text-[#C4B5FD]/80">
            Botlu Test: 0 maliyetle oyunları otomatik test etmek için anında cevaplayan botlar ekle.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playChime();
                void onModAction({ kind: 'add-bots', count: 1 });
              }}
              disabled={mod.botCount >= 12}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 text-xs font-extrabold text-white transition hover:bg-[#6D28D9] disabled:opacity-40"
            >
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              <span>+1 Bot</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playChime();
                void onModAction({ kind: 'add-bots', count: 4 });
              }}
              disabled={mod.botCount >= 12}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#5B21B6] px-3 text-xs font-extrabold text-white transition hover:bg-[#4C1D95] disabled:opacity-40"
            >
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              <span>+4 Bot</span>
            </button>
            {mod.botCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  void onModAction({ kind: 'clear-bots' });
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-[#C81E3D] transition hover:bg-[#FFF0F3] dark:bg-[#2B1422] dark:text-[#FB7185] dark:hover:bg-[#43121E]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Botları Temizle</span>
              </button>
            )}
          </div>
        </div>

        {/* Botsuz Test (Hepsi Ben) */}
        <div className="space-y-2 border-t border-[#7C3AED]/15 pt-3 dark:border-[#C4B5FD]/15">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#0C7A4D] dark:text-[#34D399]" aria-hidden="true" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0C7A4D] dark:text-[#34D399]">
              Botsuz Test Modu (Hepsi Ben)
            </span>
          </div>
          <p className="text-[11px] font-semibold text-[#5B21B6]/80 dark:text-[#C4B5FD]/80">
            2-3 kişilik oyunları botsuz ve tek başına oynamak için kendi kontrolünde koltuklar ekle, aralarında geçiş yap.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playChime();
                void onModAction({ kind: 'add-test-seats', count: 1 });
              }}
              disabled={mod.testSeatCount >= 12}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0C7A4D] px-3 text-xs font-extrabold text-white transition hover:bg-[#09623D] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>+1 Koltuk</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playChime();
                void onModAction({ kind: 'add-test-seats', count: 2 });
              }}
              disabled={mod.testSeatCount >= 12}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#047857] px-3 text-xs font-extrabold text-white transition hover:bg-[#065F46] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>+2 Koltuk</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playChime();
                void onModAction({ kind: 'add-test-seats', count: 3 });
              }}
              disabled={mod.testSeatCount >= 12}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#065F46] px-3 text-xs font-extrabold text-white transition hover:bg-[#064E3B] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>+3 Koltuk</span>
            </button>
            {mod.testSeatCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  void onModAction({ kind: 'clear-test-seats' });
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-[#C81E3D] transition hover:bg-[#FFF0F3] dark:bg-[#2B1422] dark:text-[#FB7185] dark:hover:bg-[#43121E]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Koltukları Temizle</span>
              </button>
            )}
          </div>

          {mod.testSeatCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {roomState.players
                .filter((p) => p.isTestSeat || p.isModeratorPlayer)
                .map((seat) => {
                  const isActiveSeat = roomState.me?.playerId === seat.id;
                  return (
                    <button
                      key={seat.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        void onModAction({ kind: 'switch-test-seat', playerId: seat.id });
                      }}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-extrabold transition ${
                        isActiveSeat
                          ? 'bg-[#C91868] text-white shadow-sm'
                          : 'bg-white text-[#240B18] hover:bg-[#FDF0F6] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#3B1A2D]'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: seat.avatarColor }}
                      />
                      <span>{seat.nickname}</span>
                      {isActiveSeat && <span className="text-[10px] opacity-85">(Aktif)</span>}
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      </section>

      {/* 0. Oda Giriş Şifresi (İzleyici PIN) */}
      <section className="space-y-3 rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/22 dark:bg-[#2B1422]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
                Oda Giriş Şifresi (İzleyici PIN)
              </h3>
              <p className="mt-0.5 text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                Açıkken odaya sadece bu şifreyi verdiğin (örneğin DM&apos;den attığın) izleyiciler katılabilir.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({ kind: 'set-entry-pin', enabled: !mod.entryPinEnabled });
            }}
            aria-pressed={mod.entryPinEnabled}
            className={`min-h-[36px] rounded-xl px-3 text-xs font-extrabold transition ${
              mod.entryPinEnabled
                ? 'bg-[#DDF6EB] text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                : 'bg-[#FFF0F3] text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]'
            }`}
          >
            {mod.entryPinEnabled ? 'Şifre Zorunlu: Açık' : 'Şifre Zorunlu: Kapalı'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C91868]/15 bg-white p-3 dark:border-[#FF6BB0]/18 dark:bg-[#200E19]">
          <span className="text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
            Şu anki şifre:
          </span>
          <span className="font-scoreboard rounded-lg bg-[#FCE6F0] px-3 py-1 text-sm font-extrabold tracking-widest text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
            {entryPinHidden
              ? '•'.repeat(Math.max(4, mod.entryPin.length))
              : mod.entryPin}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setEntryPinHidden((prev) => !prev);
            }}
            aria-label={entryPinHidden ? 'Şifreyi göster' : 'Şifreyi gizle'}
            aria-pressed={entryPinHidden}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#FDF2F7] px-2.5 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]"
          >
            {entryPinHidden ? (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Göster</span>
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gizle</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleCopyEntryPin()}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#FDF2F7] px-2.5 text-xs font-extrabold text-[#240B18] transition hover:bg-[#FCE2EE] hover:text-[#C91868] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C] dark:hover:text-[#FF6BB0]"
          >
            {entryPinCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0C7A4D] dark:text-[#34D399]" aria-hidden="true" />
                <span>Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kopyala</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleGenerateRandomEntryPin}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#FDF2F7] px-2.5 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C]"
          >
            <Dices className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rastgele</span>
          </button>
        </div>

        <form
          onSubmit={handleSaveEntryPin}
          className="flex gap-2 rounded-xl border border-[#C91868]/12 bg-white p-2.5 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]"
        >
          <label htmlFor="sec-entry-pin-input" className="sr-only">
            Özel İzleyici Giriş Şifresi
          </label>
          <input
            id="sec-entry-pin-input"
            type="text"
            minLength={2}
            maxLength={32}
            value={entryPinDraft}
            onChange={(e) => setEntryPinDraft(e.target.value)}
            placeholder="Yeni şifre yaz (örn: ECE2027)"
            className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]"
          />
          <button
            type="submit"
            disabled={entryPinDraft.trim().length < 2}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#C91868] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#AD1258] disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kaydet</span>
          </button>
        </form>
      </section>

      {/* 1. Oda Erişim & Sahne Koruması */}
      <section className="space-y-2.5 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
              Oda Erişimi &amp; Mesaj Onayı
            </h3>
            <p className="text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              Odaya kimlerin nasıl gireceğini ve cevapların ekrana nasıl çıkacağını kontrol et.
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <ToggleChip
            checked={roomState.safeModeEnabled}
            label="Mesaj Ön-Onayı (Güvenli Mod)"
            hint="Açıkken oyuncuların yazdığı yanıtlar ekrana çıkmadan önce senin onayına gelir."
            activeTone="emerald"
            onToggle={() =>
              void onModAction({
                kind: 'toggle-safe-mode',
                enabled: !roomState.safeModeEnabled,
              })
            }
          />
          <ToggleChip
            checked={roomState.roomLocked}
            label="Oda Kilidi"
            hint={
              roomState.roomLocked
                ? 'Şu an kilitli — yeni kimse giremez, içeridekiler devam eder.'
                : 'Açıkken yeni kimse odaya giremez; mevcut oyuncular oynamaya devam eder.'
            }
            activeTone="amber"
            onToggle={() =>
              void onModAction({
                kind: 'toggle-room-lock',
                locked: !roomState.roomLocked,
              })
            }
          />
          <ToggleChip
            checked={roomState.waitingRoomEnabled}
            label="Bekleme Odası"
            hint="Açıkken yeni gelenler direkt giremez, 'Oyuncular' sekmesinden senin onayını bekler."
            activeTone="lime"
            onToggle={() =>
              void onModAction({
                kind: 'toggle-waiting-room',
                enabled: !roomState.waitingRoomEnabled,
              })
            }
          />
        </div>
      </section>

      {/* 2. İçerik, Küfür & Spam Filtresi */}
      <section className="space-y-2.5 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="flex items-center gap-2">
          <MessageSquareWarning className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
              Küfür, Link &amp; İstenmeyen Kelime Filtresi
            </h3>
            <p className="text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              İsimlerde ve oyun cevaplarında uygunsuz içerikleri otomatik engeller.
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <ToggleChip
            checked={sec.profanityFilterEnabled}
            label="Küfür & Argo Filtresi"
            hint="Türkçe/İngilizce küfür, argo ve harf değiştirerek gizlenen kötü kelimeleri engeller."
            activeTone="emerald"
            onToggle={() =>
              patchSecurity({ profanityFilterEnabled: !sec.profanityFilterEnabled })
            }
          />
          <ToggleChip
            checked={sec.spamLinkFilterEnabled}
            label="Link & Telefon Numarası Engeli"
            hint="Web sitesi adresi, @etiket ve telefon numarası yazılmasını engeller."
            activeTone="emerald"
            onToggle={() =>
              patchSecurity({ spamLinkFilterEnabled: !sec.spamLinkFilterEnabled })
            }
          />
          <ToggleChip
            checked={sec.rejectHtmlMarkup}
            label="Zararlı Kod Koruması"
            hint="Yazı alanlarına sistem kodu veya HTML etiketi yazılmasını engeller."
            activeTone="emerald"
            onToggle={() => patchSecurity({ rejectHtmlMarkup: !sec.rejectHtmlMarkup })}
          />
        </div>

        <div className="rounded-xl border border-[#C91868]/12 bg-white p-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
          <form onSubmit={handleAddBlockedWord} className="flex gap-2">
            <label htmlFor="custom-blocked-word" className="sr-only">
              Özel yasaklı kelime ekle
            </label>
            <input
              id="custom-blocked-word"
              type="text"
              maxLength={40}
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="Yasaklamak istediğin kelimeyi yaz..."
              className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65] focus:border-[#C91868] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#C91868] px-3 text-xs font-extrabold text-white transition hover:bg-[#AD1258]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ekle</span>
            </button>
          </form>

          {sec.customBlockedWords.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {sec.customBlockedWords.map((word) => (
                <span
                  key={word}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C91868]/20 bg-[#FCE9F2] px-2.5 py-1 text-xs font-bold text-[#240B18] dark:border-[#FF6BB0]/25 dark:bg-[#3B1A2D] dark:text-[#FCEEF5]"
                >
                  <span>{word}</span>
                  <button
                    type="button"
                    aria-label={`${word} kelimesini listeden kaldır`}
                    onClick={() => handleRemoveBlockedWord(word)}
                    className="rounded-md p-0.5 text-[#C81E3D] hover:bg-white dark:text-[#FB7185] dark:hover:bg-[#200E19]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
              Özel yasaklı kelime yok. Eklediğin kelimeler kullanıcı adlarında ve cevaplarda yasaklanır.
            </p>
          )}
        </div>
      </section>

      {/* 3. Spama Karşı Hız Sınırı */}
      <section className="space-y-3 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
              Spama Karşı Hız Sınırı
            </h3>
            <p className="text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              Birinin art arda çok hızlı mesaj/tıklama gönderip oyunu bozmasını önler.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <ToggleChip
            checked={sec.rateLimitEnabled}
            label="Hız Sınırı"
            hint="Saniyede aşırı fazla işlem yapılmasını engeller."
            activeTone="emerald"
            onToggle={() => patchSecurity({ rateLimitEnabled: !sec.rateLimitEnabled })}
          />
          <ToggleChip
            checked={sec.rateLimitExemptMods}
            label="Yöneticiye Sınır Yok"
            hint="Sen hızlı tıklasan bile sistem seni asla engellemez."
            activeTone="lime"
            onToggle={() =>
              patchSecurity({ rateLimitExemptMods: !sec.rateLimitExemptMods })
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#C91868]/12 bg-white p-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
          <div>
            <label
              htmlFor="sec-rate-max"
              className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
            >
              Saniyede En Fazla İşlem
            </label>
            <Select
              id="sec-rate-max"
              wrapperClassName="w-full"
              value={sec.rateLimitMaxPerSec}
              disabled={!sec.rateLimitEnabled}
              onChange={(e) => patchSecurity({ rateLimitMaxPerSec: Number(e.target.value) })}
              className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
            >
              {[5, 8, 10, 12, 15, 20, 30, 50].map((v) => (
                <option key={v} value={v}>
                  {v} işlem / sn
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="sec-rate-warn"
              className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
            >
              Ceza Öncesi Uyarı
            </label>
            <Select
              id="sec-rate-warn"
              wrapperClassName="w-full"
              value={sec.rateLimitWarnings}
              disabled={!sec.rateLimitEnabled}
              onChange={(e) => patchSecurity({ rateLimitWarnings: Number(e.target.value) })}
              className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
            >
              {[1, 2, 3, 5, 8].map((v) => (
                <option key={v} value={v}>
                  {v} uyarı
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="sec-rate-action"
              className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
            >
              Sınırı Aşana Ne Olsun?
            </label>
            <Select
              id="sec-rate-action"
              wrapperClassName="w-full"
              value={sec.rateLimitAction}
              disabled={!sec.rateLimitEnabled}
              onChange={(e) =>
                patchSecurity({
                  rateLimitAction: e.target.value as SecuritySettings['rateLimitAction'],
                })
              }
              className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
            >
              <option value="warn-only">Sadece Uyar</option>
              <option value="temp-ban">Geçici Engelle</option>
            </Select>
          </div>

          <div>
            <label
              htmlFor="sec-rate-ban-min"
              className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
            >
              Geçici Engel Süresi
            </label>
            <Select
              id="sec-rate-ban-min"
              wrapperClassName="w-full"
              value={sec.rateLimitBanMinutes}
              disabled={!sec.rateLimitEnabled || sec.rateLimitAction !== 'temp-ban'}
              onChange={(e) => patchSecurity({ rateLimitBanMinutes: Number(e.target.value) })}
              className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
            >
              {[1, 2, 5, 10, 15, 30, 60].map((v) => (
                <option key={v} value={v}>
                  {v} dakika
                </option>
              ))}
            </Select>
          </div>
        </div>
      </section>

      {/* 4. Bot, Bağlantı & Şifre Koruması */}
      <section className="space-y-3 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
              Bot, Bağlantı &amp; Şifre Koruması
            </h3>
            <p className="text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              Sahte bot girişlerini ve şifre deneme saldırılarını engeller.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <ToggleChip
            checked={sec.botGuardEnabled}
            label="Otomatik Bot Koruması"
            hint="Sahte giriş yapan otomatik yazılımları gizli tuzak ve hız kontrolüyle engeller."
            activeTone="emerald"
            onToggle={() => patchSecurity({ botGuardEnabled: !sec.botGuardEnabled })}
          />
          <ToggleChip
            checked={sec.bruteForceEnabled}
            label="Yanlış Şifre Koruması"
            hint="Giriş şifresini art arda yanlış deneyen kişiyi geçici olarak kilitler."
            activeTone="emerald"
            onToggle={() => patchSecurity({ bruteForceEnabled: !sec.bruteForceEnabled })}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#C91868]/12 bg-white p-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
          <div>
            <label
              htmlFor="sec-max-ip"
              className="mb-1 flex items-center gap-1 text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
            >
              <Wifi className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Aynı İnternetten Kişi</span>
            </label>
            <Select
              id="sec-max-ip"
              wrapperClassName="w-full"
              value={sec.maxConnectionsPerIp}
              onChange={(e) => patchSecurity({ maxConnectionsPerIp: Number(e.target.value) })}
              className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#240B18] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
            >
              {[3, 5, 10, 15, 25, 50, 100].map((v) => (
                <option key={v} value={v}>
                  En fazla {v} kişi
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="sec-min-form"
              className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
            >
              En Hızlı Giriş Süresi
            </label>
            <Select
              id="sec-min-form"
              wrapperClassName="w-full"
              value={sec.minFormFillMs}
              disabled={!sec.botGuardEnabled}
              onChange={(e) => patchSecurity({ minFormFillMs: Number(e.target.value) })}
              className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
            >
              {[0, 300, 600, 1000, 2000].map((v) => (
                <option key={v} value={v}>
                  {v === 0 ? 'Sınır yok' : `${v} ms`}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="sec-bf-attempts"
              className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
            >
              Yanlış Şifre Hakkı
            </label>
            <Select
              id="sec-bf-attempts"
              wrapperClassName="w-full"
              value={sec.bruteForceMaxAttempts}
              disabled={!sec.bruteForceEnabled}
              onChange={(e) => patchSecurity({ bruteForceMaxAttempts: Number(e.target.value) })}
              className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
            >
              {[3, 5, 8, 10, 15].map((v) => (
                <option key={v} value={v}>
                  {v} deneme
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="sec-bf-lock-min"
              className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
            >
              Kilit Süresi
            </label>
            <Select
              id="sec-bf-lock-min"
              wrapperClassName="w-full"
              value={sec.bruteForceLockMinutes}
              disabled={!sec.bruteForceEnabled}
              onChange={(e) => patchSecurity({ bruteForceLockMinutes: Number(e.target.value) })}
              className="min-h-[40px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] pl-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
            >
              {[1, 5, 10, 15, 30, 60].map((v) => (
                <option key={v} value={v}>
                  {v} dakika
                </option>
              ))}
            </Select>
          </div>
        </div>

        {mod.bruteForceLockedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              void onModAction({ kind: 'clear-brute-force-locks' });
            }}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#B45309]/40 bg-[#FFF8EB] px-3 text-xs font-extrabold text-[#78350F] transition hover:brightness-95 dark:border-[#FBBF24]/35 dark:bg-[#3B2609] dark:text-[#FCD34D]"
          >
            <Unlock className="h-4 w-4" aria-hidden="true" />
            <span>Kilitli Şifre Denemelerini Aç ({mod.bruteForceLockedCount})</span>
          </button>
        )}

        <div className="rounded-xl border border-[#C91868]/12 bg-white p-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
          <div className="mb-1.5 text-[11px] font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            Yönetici Şifresini Değiştir
          </div>
          <p className="mb-2 text-[11px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
            Bu senin yönetim paneline giriş şifrendir (en az 4 karakter).
          </p>
          <form onSubmit={handleChangePin} className="flex gap-2">
            <label htmlFor="sec-change-pin" className="sr-only">
              Yeni Yönetici Şifresi
            </label>
            <input
              id="sec-change-pin"
              type="text"
              minLength={4}
              maxLength={64}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="Yeni yönetici şifresi..."
              className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]"
            />
            <button
              type="submit"
              disabled={newPin.trim().length < 4}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#C91868] px-3 text-xs font-extrabold text-white transition hover:bg-[#AD1258] disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Güncelle</span>
            </button>
          </form>
        </div>
      </section>

      {/* 5. Engellenen Kişiler */}
      <BannedPlayersSection
        activeBans={activeBans}
        serverNow={serverNow}
        onModAction={onModAction}
        defaultBanScope={sec.defaultBanScope}
        onChangeDefaultBanScope={(scope) => patchSecurity({ defaultBanScope: scope })}
      />

      {/* 6. Son İşlem Geçmişi */}
      <section className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-3 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <button
          type="button"
          onClick={() => setShowAuditLogs((v) => !v)}
          aria-expanded={showAuditLogs}
          className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl px-2 text-xs font-extrabold uppercase tracking-wider text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]"
        >
          <span className="inline-flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
            <span>Son İşlem Geçmişi ({auditLogs.length})</span>
          </span>
          {showAuditLogs ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {showAuditLogs && (
          <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {auditLogs.length === 0 ? (
              <p className="px-2 py-2 text-xs font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                Henüz kayıt yok.
              </p>
            ) : (
              auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-[#C91868]/10 bg-white px-3 py-2 text-[11px] dark:border-[#FF6BB0]/15 dark:bg-[#200E19]"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="font-scoreboard font-bold text-[#7D4B65] dark:text-[#B488A0]">
                      {formatTimeShort(log.createdAt)}
                    </span>
                    <span className="rounded-md bg-[#FCE9F2] px-1.5 py-0.5 font-extrabold text-[#C91868] dark:bg-[#3B1A2D] dark:text-[#FF6BB0]">
                      {log.action}
                    </span>
                    <span className="truncate font-semibold text-[#240B18] dark:text-[#FCEEF5]">
                      {log.detail}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
}
