import { memo } from 'react';

/**
 * Toz Pembe Stüdyo Arka Planı:
 * Referans fotoğraftaki yumuşak toz pembe peluş stüdyo, yuvarlak pencere kafes siluetleri,
 * fıstık yeşili (dev iPod) ve şeker pembesi yumuşak ışık huzmeleri.
 */
export const AuroraStage = memo(function AuroraStage() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#FFF3F8] via-[#FCE6F0] to-[#F7CFE1]"
    >
      {/* Yumuşak Şeker Pembe ışık huzmesi */}
      <div
        className="blush-orb-1 absolute -top-[18%] left-[6%] h-[58vh] w-[68vw] rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(236, 82, 152, 0.22) 0%, rgba(247, 184, 212, 0.12) 52%, transparent 75%)',
        }}
      />

      {/* Sağ alt Fıstık Yeşili (iPod) pastel ışık yansıması */}
      <div
        className="blush-orb-2 absolute -bottom-[14%] right-[4%] h-[48vh] w-[52vw] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(197, 223, 58, 0.24) 0%, rgba(197, 223, 58, 0.06) 55%, transparent 75%)',
        }}
      />

      {/* Sol orta süt beyaz / krom parıltısı */}
      <div
        className="blush-orb-1 absolute -left-[10%] top-[30%] h-[42vh] w-[42vw] rounded-full blur-[100px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(255, 255, 255, 0.7) 0%, transparent 70%)',
        }}
      />

      {/* Fotoğraftaki yuvarlak stüdyo pencerelerinden ilhamlı ince geometrik halkalar */}
      <div
        className="absolute -left-24 top-24 h-72 w-72 rounded-full border border-[#C91868]/10 bg-white/25"
      />
      <div
        className="absolute -right-20 top-40 h-64 w-64 rounded-full border border-[#C91868]/10 bg-white/20"
      />

      {/* Peluş mikro nokta dokusu */}
      <div className="plush-dot-pattern absolute inset-0" />
    </div>
  );
});
