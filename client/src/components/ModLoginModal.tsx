import { useState, type FormEvent } from 'react';
import { Crown, KeyRound, X } from 'lucide-react';
import { soundEngine } from '../lib/soundEngine.js';

interface ModLoginModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (pin: string) => Promise<{ ok: boolean; message?: string }>;
}

export function ModLoginModal({ open, onClose, onLogin }: ModLoginModalProps) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setError(res.message ?? 'Giriş başarısız.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08080A]/80 p-4 backdrop-blur-md">
      <div className="vip-stage-card w-full max-w-sm rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4C95D]/40 bg-[#F4C95D]/12 text-[#F4C95D]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#F8F5EE]">
                Moderatör Girişi
              </h2>
              <p className="text-xs text-[#B8B4AC]">Ece Sahne Kontrolü</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#B8B4AC] transition hover:bg-[#22222B] hover:text-[#F8F5EE]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="mod-pin"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#B8B4AC]"
            >
              Moderatör PIN
            </label>
            <input
              id="mod-pin"
              type="password"
              autoFocus
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Sunucu PIN kodunu girin"
              className="min-h-[48px] w-full rounded-xl border border-[#F8F5EE]/15 bg-[#08080A] px-4 text-base text-[#F8F5EE] placeholder:text-[#9A958E] focus:border-[#F4C95D] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#FF2E54]/45 bg-[#FF2E54]/12 px-3 py-2 text-xs font-semibold text-[#FF9CAE]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#F4C95D] px-4 text-sm font-extrabold uppercase tracking-wide text-[#08080A] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
          >
            <Crown className="h-4 w-4" />
            <span>{loading ? 'Doğrulanıyor...' : 'Kontrolü Aç'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
