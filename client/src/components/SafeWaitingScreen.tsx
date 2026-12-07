import { ShieldCheck, Sparkles } from 'lucide-react';

interface SafeWaitingScreenProps {
  notice: string | null;
}

export function SafeWaitingScreen({ notice }: SafeWaitingScreenProps) {
  return (
    <div className="vip-stage-card flex flex-col items-center justify-center rounded-2xl p-8 text-center sm:p-10">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#22E58B]/35 bg-[#22E58B]/12 text-[#22E58B]">
        <ShieldCheck className="h-8 w-8" />
      </div>
      <h2 className="font-display text-2xl font-extrabold text-[#F8F5EE] sm:text-3xl">
        Yeni Yıl Bekleme Ekranı
      </h2>
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#B8B4AC]">
        {notice ?? '2027 manifest enerjisiyle bir sonraki sahne oyunu hazırlanıyor.'}
      </p>
      <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-[#F4C95D]/35 bg-[#F4C95D]/10 px-4 py-2 text-xs font-bold text-[#F4C95D]">
        <Sparkles className="h-4 w-4" />
        <span>Ece yeni turu başlatmak üzere</span>
      </div>
    </div>
  );
}
