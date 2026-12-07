import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Crown, Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { soundEngine } from '../lib/soundEngine.js';

interface ModLoginModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (pin: string) => Promise<{ ok: boolean; message?: string }>;
}

export function ModLoginModal({ open, onClose, onLogin }: ModLoginModalProps) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    soundEngine.playPop();
    setLoading(true);
    const res = await onLogin(pin);
    setLoading(false);
    if (res.ok) {
      soundEngine.playChime();
      setPin('');
      onClose();
    } else {
      soundEngine.playWrong();
      setError(res.message ?? 'Giriş başarısız.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mod-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#240B18]/55 p-4 backdrop-blur-md"
    >
      <div className="pink-stage-card w-full max-w-sm rounded-3xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FCE9F2] text-[#C91868]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="mod-login-title" className="font-display text-lg font-extrabold text-[#240B18]">
                Moderatör Girişi
              </h2>
              <p className="text-xs font-semibold text-[#5F2F48]">Ece Sahne Kontrolü</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5F2F48] transition hover:bg-[#FCE9F2] hover:text-[#240B18]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="mod-pin"
              className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#5F2F48]"
            >
              Moderatör PIN
            </label>
            <div className="relative flex items-center">
              <input
                ref={inputRef}
                id="mod-pin"
                type={showPin ? 'text' : 'password'}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'mod-pin-error' : undefined}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Sunucu PIN kodunu girin"
                className="min-h-[48px] w-full rounded-2xl border-2 border-[#C91868]/20 bg-white pl-4 pr-12 text-base font-bold text-[#240B18] placeholder:text-[#7D4B65]/75 focus:border-[#C91868]"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'PIN kodunu gizle' : 'PIN kodunu göster'}
                className="absolute right-1 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5F2F48] hover:text-[#240B18]"
              >
                {showPin ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              id="mod-pin-error"
              role="alert"
              className="flex items-center gap-2 rounded-2xl border border-[#C81E3D]/35 bg-[#FFF0F3] px-3 py-2.5 text-xs font-bold text-[#9F1239]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-4 text-sm font-extrabold uppercase tracking-wide text-white shadow-sm transition hover:bg-[#AD1258] active:scale-[0.98] disabled:opacity-50"
          >
            <Crown className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? 'Doğrulanıyor...' : 'Kontrolü Aç'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
