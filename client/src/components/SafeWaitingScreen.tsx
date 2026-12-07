import { ShieldCheck, Sparkles } from 'lucide-react';

interface SafeWaitingScreenProps {
  notice: string | null;
}

export function SafeWaitingScreen({ notice }: SafeWaitingScreenProps) {
  return (
    <div className="manifest-card-glow flex flex-col items-center justify-center rounded-3xl p-8 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#06D6A0]/15 text-[#06D6A0]">
        <ShieldCheck className="h-8 w-8" />
      </div>
      <h2 className="font-display text-2xl font-extrabold text-white">
        Yeni Yıl Bekleme Ekranı ✨
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-purple-200/80">
        {notice ?? '2027 manifest enerjisiyle bir sonraki oyuna hazırlanıyoruz!'}
      </p>
      <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#FFD166]/30 bg-[#FFD166]/10 px-4 py-2 text-xs font-bold text-[#FFD166]">
        <Sparkles className="h-4 w-4" />
        Ece yeni turu başlatmak üzere
      </div>
    </div>
  );
}
