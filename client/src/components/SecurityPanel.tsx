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
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Unlock,
  UserCheck,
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
        {hint && <div className="mt-0.5 text-[11px] font-semibold opacity-80">{hint}</div>}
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
  if (scope === 'device') return 'Yalnızca Cihaz';
  if (scope === 'ip') return 'Yalnızca IP';
  return 'Cihaz + IP';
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

export function SecurityPanel({ roomState, serverNow, onModAction }: SecurityPanelProps) {
  const mod = roomState.mod;
  const [newWord, setNewWord] = useState('');
  const [newPin, setNewPin] = useState('');
  const [entryPinDraft, setEntryPinDraft] = useState('');
  const [entryPinCopied, setEntryPinCopied] = useState(false);
  const [entryPinHidden, setEntryPinHidden] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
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
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] px-4 py-3 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#5F2F48] dark:text-[#DAB5C9]">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-2.5 py-1.5 font-extrabold text-[#240B18] shadow-2xs dark:bg-[#200E19] dark:text-[#FCEEF5]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0C7A4D] dark:text-[#34D399]" aria-hidden="true" />
            Güvenlik Kontrol Merkezi
          </span>
          <span className="rounded-xl bg-white/80 px-2.5 py-1.5 font-scoreboard dark:bg-[#200E19]/85">
            Engel: <strong className="text-[#C81E3D] dark:text-[#FB7185]">{activeBans.length}</strong>
          </span>
          <span className="rounded-xl bg-white/80 px-2.5 py-1.5 font-scoreboard dark:bg-[#200E19]/85">
            PIN Kilidi: <strong className="text-[#B45309] dark:text-[#FBBF24]">{mod.bruteForceLockedCount}</strong>
          </span>
          <span className="rounded-xl bg-white/80 px-2.5 py-1.5 font-scoreboard dark:bg-[#200E19]/85">
            Hız Limiti: <strong className="text-[#240B18] dark:text-[#FCEEF5]">{sec.rateLimitEnabled ? `${sec.rateLimitMaxPerSec}/sn` : 'Kapalı'}</strong>
          </span>
          <span className="rounded-xl bg-white/80 px-2.5 py-1.5 font-scoreboard dark:bg-[#200E19]/85">
            IP Sınırı: <strong className="text-[#240B18] dark:text-[#FCEEF5]">{sec.maxConnectionsPerIp}</strong>
          </span>
        </div>

        {confirmResetSec ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setConfirmResetSec(false);
                soundEngine.playPop();
                void onModAction({ kind: 'reset-security-settings' });
              }}
              className="min-h-[44px] rounded-xl bg-[#C81E3D] px-3 text-xs font-extrabold text-white"
            >
              Sıfırlamayı Onayla
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetSec(false)}
              className="min-h-[44px] rounded-xl border border-[#C91868]/20 bg-white px-3 text-xs font-bold text-[#5F2F48] dark:border-[#FF6BB0]/25 dark:bg-[#200E19] dark:text-[#DAB5C9]"
            >
              İptal
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmResetSec(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C91868]/20 bg-white px-3 text-xs font-extrabold text-[#5F2F48] transition hover:border-[#C91868] hover:text-[#240B18] dark:border-[#FF6BB0]/25 dark:bg-[#200E19] dark:text-[#DAB5C9] dark:hover:border-[#FF6BB0] dark:hover:text-[#FCEEF5]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Varsayılana Sıfırla</span>
          </button>
        )}
      </div>

      {/* 0. TikTok DM İzleyici Giriş PIN'i */}
      <section className="space-y-3 rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/22 dark:bg-[#2B1422]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
                İzleyici Giriş PIN&apos;i (TikTok DM)
              </h3>
              <p className="text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
                Yayına gelen herkes giremez; sadece DM&apos;den bu PIN&apos;i verdiğin izleyiciler adıyla katılabilir.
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
            className={`min-h-[38px] rounded-xl px-3 text-xs font-extrabold transition ${
              mod.entryPinEnabled
                ? 'bg-[#DDF6EB] text-[#06472C] dark:bg-[#0D3826] dark:text-[#6EE7B7]'
                : 'bg-[#FFF0F3] text-[#9F1239] dark:bg-[#43121E] dark:text-[#FDA4AF]'
            }`}
          >
            {mod.entryPinEnabled ? 'PIN Zorunlu: Açık' : 'PIN Zorunlu: Kapalı'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C91868]/15 bg-white p-3 dark:border-[#FF6BB0]/18 dark:bg-[#200E19]">
          <span className="text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]">
            Aktif Giriş PIN&apos;i:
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
            aria-label={entryPinHidden ? "Giriş PIN'ini göster" : "Giriş PIN'ini gizle"}
            aria-pressed={entryPinHidden}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FDF2F7] px-3 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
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
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FDF2F7] px-3 text-xs font-extrabold text-[#240B18] transition hover:bg-[#FCE2EE] hover:text-[#C91868] dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:hover:bg-[#381B2C] dark:hover:text-[#FF6BB0]"
          >
            {entryPinCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0C7A4D] dark:text-[#34D399]" aria-hidden="true" />
                <span>Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>DM İçin Kopyala</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleGenerateRandomEntryPin}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FDF2F7] px-3 text-xs font-extrabold text-[#5F2F48] transition hover:bg-[#FCE2EE] hover:text-[#240B18] dark:bg-[#2B1422] dark:text-[#DAB5C9] dark:hover:bg-[#381B2C] dark:hover:text-[#FCEEF5]"
          >
            <Dices className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rastgele Üret</span>
          </button>
        </div>

        <form
          onSubmit={handleSaveEntryPin}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C91868]/12 bg-white p-2.5 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]"
        >
          <label htmlFor="sec-entry-pin-input" className="sr-only">
            Özel İzleyici Giriş PIN Kodu
          </label>
          <input
            id="sec-entry-pin-input"
            type="text"
            minLength={2}
            maxLength={32}
            value={entryPinDraft}
            onChange={(e) => setEntryPinDraft(e.target.value)}
            placeholder="İstediğin PIN'i yaz (min 2 karakter, örn: ECE2027)"
            className="min-h-[44px] min-w-[200px] flex-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]"
          />
          <button
            type="submit"
            disabled={entryPinDraft.trim().length < 2}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C91868] px-4 text-xs font-extrabold text-white transition hover:bg-[#AD1258] disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>PIN Oluştur / Kaydet</span>
          </button>
        </form>
      </section>

      {/* 1. Oda Erişim & Sahne Koruması */}
      <section className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="mb-3 flex items-center gap-2">
          <Lock className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
            Oda Erişimi &amp; Sahne Ön-Onayı
          </h3>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <ToggleChip
            checked={roomState.safeModeEnabled}
            label="Güvenli Mod (Ön-Onay)"
            hint="Oyuncu metinleri ekrana çıkmadan önce onayınıza gelir"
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
            hint={roomState.roomLocked ? 'Yeni oyuncu girişleri kapalı' : 'Yeni oyuncular katılabilir'}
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
            hint="Katılanlar önce sizin onayınızı bekler"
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
      <section className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="mb-3 flex items-center gap-2">
          <MessageSquareWarning className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
            İçerik, Küfür &amp; Spam Filtresi
          </h3>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <ToggleChip
            checked={sec.profanityFilterEnabled}
            label="Küfür & Argo Filtresi"
            hint="TR/EN argo ve gizleme (l33t) engeli"
            activeTone="emerald"
            onToggle={() =>
              patchSecurity({ profanityFilterEnabled: !sec.profanityFilterEnabled })
            }
          />
          <ToggleChip
            checked={sec.spamLinkFilterEnabled}
            label="Link & Telefon Spam"
            hint="URL, @etiket ve telefon no engeli"
            activeTone="emerald"
            onToggle={() =>
              patchSecurity({ spamLinkFilterEnabled: !sec.spamLinkFilterEnabled })
            }
          />
          <ToggleChip
            checked={sec.rejectHtmlMarkup}
            label="HTML / XSS Koruması"
            hint="Kod ve etiket enjeksiyonunu reddet"
            activeTone="emerald"
            onToggle={() => patchSecurity({ rejectHtmlMarkup: !sec.rejectHtmlMarkup })}
          />
        </div>

        <div className="mt-3 rounded-xl border border-[#C91868]/12 bg-white p-3 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]">
          <form onSubmit={handleAddBlockedWord} className="flex flex-wrap items-center gap-2">
            <label htmlFor="custom-blocked-word" className="sr-only">
              Özel yasaklı kelime ekle
            </label>
            <input
              id="custom-blocked-word"
              type="text"
              maxLength={40}
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="Özel yasaklı kelime / ifade ekle..."
              className="min-h-[44px] min-w-[200px] flex-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65] focus:border-[#C91868] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#C91868] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#AD1258]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Kelime Ekle</span>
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
              Henüz özel yasaklı kelime eklenmedi. Eklediğiniz kelimeler rumuz ve oyun yanıtlarında engellenir.
            </p>
          )}
        </div>
      </section>

      {/* 3. Hız Limiti (Flood) & Bağlantı & Bot & PIN Güvenliği */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Flood / Rate Limit */}
        <section className="space-y-3 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
              Hız &amp; Flood Koruması (Rate Limit)
            </h3>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <ToggleChip
              checked={sec.rateLimitEnabled}
              label="Flood Koruması"
              hint="Saniyelik olay limiti"
              activeTone="emerald"
              onToggle={() => patchSecurity({ rateLimitEnabled: !sec.rateLimitEnabled })}
            />
            <ToggleChip
              checked={sec.rateLimitExemptMods}
              label="Moderatör Muafiyeti"
              hint="Yayıncı hızlı tıklamada engellenmez"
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
                Maks İstek / Saniye
              </label>
              <select
                id="sec-rate-max"
                value={sec.rateLimitMaxPerSec}
                disabled={!sec.rateLimitEnabled}
                onChange={(e) => patchSecurity({ rateLimitMaxPerSec: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
              >
                {[5, 8, 10, 12, 15, 20, 30, 50].map((v) => (
                  <option key={v} value={v}>
                    {v} istek / sn
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sec-rate-warn"
                className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
              >
                Uyarı Hakkı
              </label>
              <select
                id="sec-rate-warn"
                value={sec.rateLimitWarnings}
                disabled={!sec.rateLimitEnabled}
                onChange={(e) => patchSecurity({ rateLimitWarnings: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
              >
                {[1, 2, 3, 5, 8].map((v) => (
                  <option key={v} value={v}>
                    {v} uyarı
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sec-rate-action"
                className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
              >
                Aşım Eylemi
              </label>
              <select
                id="sec-rate-action"
                value={sec.rateLimitAction}
                disabled={!sec.rateLimitEnabled}
                onChange={(e) =>
                  patchSecurity({
                    rateLimitAction: e.target.value as SecuritySettings['rateLimitAction'],
                  })
                }
                className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
              >
                <option value="warn-only">Sadece Uyar (Ban Yok)</option>
                <option value="temp-ban">Geçici Engel Uygula</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sec-rate-ban-min"
                className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
              >
                Geçici Engel Süresi
              </label>
              <select
                id="sec-rate-ban-min"
                value={sec.rateLimitBanMinutes}
                disabled={!sec.rateLimitEnabled || sec.rateLimitAction !== 'temp-ban'}
                onChange={(e) => patchSecurity({ rateLimitBanMinutes: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
              >
                {[1, 2, 5, 10, 15, 30, 60].map((v) => (
                  <option key={v} value={v}>
                    {v} dakika
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Bağlantı, Bot & PIN Güvenliği */}
        <section className="space-y-3 rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
              Bağlantı, Bot &amp; PIN Güvenliği
            </h3>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <ToggleChip
              checked={sec.botGuardEnabled}
              label="Bot Koruması"
              hint="Honeypot + form süresi denetimi"
              activeTone="emerald"
              onToggle={() => patchSecurity({ botGuardEnabled: !sec.botGuardEnabled })}
            />
            <ToggleChip
              checked={sec.bruteForceEnabled}
              label="PIN Brute-Force Kilidi"
              hint="Hatalı PIN denemelerini kilitle"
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
                <Wifi className="h-3 w-3" aria-hidden="true" />
                IP Başına Maks Bağlantı
              </label>
              <select
                id="sec-max-ip"
                value={sec.maxConnectionsPerIp}
                onChange={(e) => patchSecurity({ maxConnectionsPerIp: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-2.5 text-xs font-extrabold text-[#240B18] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
              >
                {[3, 5, 10, 15, 25, 50, 100].map((v) => (
                  <option key={v} value={v}>
                    {v} bağlantı / IP
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sec-min-form"
                className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
              >
                Min Form Süresi
              </label>
              <select
                id="sec-min-form"
                value={sec.minFormFillMs}
                disabled={!sec.botGuardEnabled}
                onChange={(e) => patchSecurity({ minFormFillMs: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
              >
                {[0, 300, 600, 1000, 2000].map((v) => (
                  <option key={v} value={v}>
                    {v === 0 ? 'Süre sınırı yok' : `${v} ms`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sec-bf-attempts"
                className="mb-1 flex items-center gap-1 text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
              >
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                Maks Hatalı PIN
              </label>
              <select
                id="sec-bf-attempts"
                value={sec.bruteForceMaxAttempts}
                disabled={!sec.bruteForceEnabled}
                onChange={(e) => patchSecurity({ bruteForceMaxAttempts: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
              >
                {[3, 5, 8, 10, 15].map((v) => (
                  <option key={v} value={v}>
                    {v} deneme
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sec-bf-lock-min"
                className="mb-1 block text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
              >
                PIN Kilit Süresi
              </label>
              <select
                id="sec-bf-lock-min"
                value={sec.bruteForceLockMinutes}
                disabled={!sec.bruteForceEnabled}
                onChange={(e) => patchSecurity({ bruteForceLockMinutes: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-2.5 text-xs font-extrabold text-[#240B18] disabled:opacity-50 dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5]"
              >
                {[1, 5, 10, 15, 30, 60].map((v) => (
                  <option key={v} value={v}>
                    {v} dakika
                  </option>
                ))}
              </select>
            </div>
          </div>

          {mod.bruteForceLockedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                void onModAction({ kind: 'clear-brute-force-locks' });
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#B45309]/40 bg-[#FFF8EB] px-3 text-xs font-extrabold text-[#78350F] transition hover:brightness-95 dark:border-[#FBBF24]/35 dark:bg-[#3B2609] dark:text-[#FCD34D]"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>Kilitli IP&apos;lerin PIN Kilidini Kaldır ({mod.bruteForceLockedCount})</span>
            </button>
          )}

          <form
            onSubmit={handleChangePin}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C91868]/12 bg-white p-2.5 dark:border-[#FF6BB0]/15 dark:bg-[#200E19]"
          >
            <label htmlFor="sec-change-pin" className="sr-only">
              Yeni Moderatör PIN Kodu
            </label>
            <input
              id="sec-change-pin"
              type="text"
              minLength={4}
              maxLength={64}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="Yeni Mod PIN (min 4 karakter, örn: 1234)"
              className="min-h-[44px] min-w-[180px] flex-1 rounded-xl border border-[#C91868]/20 bg-[#FDF0F6] px-3 text-xs font-bold text-[#240B18] placeholder:text-[#7D4B65] dark:border-[#FF6BB0]/25 dark:bg-[#2B1422] dark:text-[#FCEEF5] dark:placeholder:text-[#B488A0]"
            />
            <button
              type="submit"
              disabled={newPin.trim().length < 4}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C91868] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#AD1258] disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>PIN Güncelle</span>
            </button>
          </form>
        </section>
      </div>

      {/* 4. Engelleme Sistemi & Aktif Engeller Yönetimi */}
      <section className="space-y-3 rounded-2xl border border-[#C91868]/20 bg-[#FDF0F6] p-4 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Ban className="h-4 w-4 text-[#C81E3D] dark:text-[#FB7185]" aria-hidden="true" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#240B18] dark:text-[#FCEEF5]">
                Engelleme Sistemi &amp; Aktif Engeller ({activeBans.length})
              </h3>
            </div>
            <p className="mt-1 text-[11px] font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
              Moderatör oturumları ve kendi IP adresiniz otomatik korunur; buradan tek tıkla engel kaldırabilirsiniz.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C91868]/20 bg-white px-3 dark:border-[#FF6BB0]/25 dark:bg-[#200E19]">
              <label
                htmlFor="sec-default-ban-scope"
                className="text-[11px] font-extrabold text-[#5F2F48] dark:text-[#DAB5C9]"
              >
                Varsayılan Kapsam:
              </label>
              <select
                id="sec-default-ban-scope"
                value={sec.defaultBanScope}
                onChange={(e) =>
                  patchSecurity({
                    defaultBanScope: e.target.value as SecuritySettings['defaultBanScope'],
                  })
                }
                className="min-h-[36px] rounded-lg bg-[#FDF0F6] px-2 text-xs font-extrabold text-[#C91868] dark:bg-[#2B1422] dark:text-[#FF6BB0]"
              >
                <option value="device">Yalnızca Cihaz (Aynı Wi-Fi dostu)</option>
                <option value="ip-and-device">Cihaz + IP Adresi</option>
              </select>
            </div>

            {activeBans.length > 0 &&
              (confirmClearAll ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClearAll(false);
                      soundEngine.playChime();
                      void onModAction({ kind: 'clear-all-bans' });
                    }}
                    className="min-h-[44px] rounded-xl bg-[#C81E3D] px-3 text-xs font-extrabold text-white"
                  >
                    Hepsini Kaldır
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="min-h-[44px] rounded-xl border border-[#C91868]/20 bg-white px-2.5 text-xs font-bold text-[#5F2F48] dark:border-[#FF6BB0]/25 dark:bg-[#200E19] dark:text-[#DAB5C9]"
                  >
                    İptal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C81E3D]/30 bg-white px-3 text-xs font-extrabold text-[#C81E3D] transition hover:bg-[#FFF0F3] dark:border-[#FB7185]/35 dark:bg-[#200E19] dark:text-[#FDA4AF] dark:hover:bg-[#43121E]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tüm Engelleri Temizle</span>
                </button>
              ))}
          </div>
        </div>

        {activeBans.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-[#0C7A4D]/25 bg-[#E6FAF1] px-3.5 py-3 text-xs font-bold text-[#06472C] dark:border-[#34D399]/30 dark:bg-[#0D3826] dark:text-[#6EE7B7]">
            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Şu anda engellenmiş hiçbir kullanıcı veya cihaz yok.</span>
          </div>
        ) : (
          <div className="space-y-2">
            {activeBans.map((ban) => (
              <div
                key={ban.id}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#C91868]/15 bg-white px-3.5 py-2.5 dark:border-[#FF6BB0]/18 dark:bg-[#200E19]"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
                      {ban.nickname ? ban.nickname : 'Anonim / Bağlantı'}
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
                    <span className="font-scoreboard text-[10px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                      #{ban.ipHint}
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
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#0C7A4D]/35 bg-[#E6FAF1] px-3 text-xs font-extrabold text-[#06472C] transition hover:brightness-95 dark:border-[#34D399]/35 dark:bg-[#0D3826] dark:text-[#6EE7B7]"
                >
                  <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Engeli Kaldır</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Güvenlik & Moderasyon Denetim Kayıtları */}
      <section className="rounded-2xl border border-[#C91868]/15 bg-[#FDF0F6] p-3 dark:border-[#FF6BB0]/18 dark:bg-[#2B1422]">
        <button
          type="button"
          onClick={() => setShowAuditLogs((v) => !v)}
          aria-expanded={showAuditLogs}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-2 text-xs font-extrabold uppercase tracking-wider text-[#5F2F48] hover:text-[#240B18] dark:text-[#DAB5C9] dark:hover:text-[#FCEEF5]"
        >
          <span className="inline-flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#C91868] dark:text-[#FF6BB0]" aria-hidden="true" />
            <span>Son Güvenlik &amp; Moderasyon Kayıtları ({auditLogs.length})</span>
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
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C91868]/10 bg-white px-3 py-2 text-[11px] dark:border-[#FF6BB0]/15 dark:bg-[#200E19]"
                >
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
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
                  <span className="font-scoreboard text-[10px] font-semibold text-[#7D4B65] dark:text-[#B488A0]">
                    {log.actor.slice(0, 12)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
}
