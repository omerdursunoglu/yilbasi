import { useState, type FormEvent } from 'react';
import { KeyRound, X } from 'lucide-react';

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
    setLoading(true);
    const res = await onLogin(pin);
    setLoading(false);
    if (res.ok) {
      setPin('');
      onClose();
    } else {
      setError(res.message ?? 'Giriş başarısız.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="manifest-card-glow w-full max-w-sm rounded-3xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD166]/15 text-[#FFD166]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">Moderatör Girişi</h2>
              <p className="text-xs text-purple-200/70">Ece Yayın Kontrol Paneli</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-purple-200 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="mod-pin" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-purple-200/80">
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
              className="min-h-[48px] w-full rounded-2xl border border-white/15 bg-[#0D071A] px-4 text-base text-white placeholder:text-purple-300/40 focus:border-[#FFD166] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[48px] w-full rounded-2xl bg-[#FFD166] px-4 text-sm font-extrabold text-[#120A24] transition hover:brightness-105 disabled:opacity-50"
          >
            {loading ? 'Doğrulanıyor...' : 'Paneli Aç 👑'}
          </button>
        </form>
      </div>
    </div>
  );
}
