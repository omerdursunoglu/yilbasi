import { memo } from 'react';

/**
 * react-bits Aurora / Particles ilhamlı düşük opaklıklı (%12-18) sahne arka planı.
 * Mor/pembe mesh gradient kullanmaz; derin obsidyen (#08080A) üzerinde şampanya altını,
 * sıvı krom ve çok hafif asit yeşili ışık huzmeleri ile ince plak dokusu sunar.
 */
export const AuroraStage = memo(function AuroraStage() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#08080A]"
    >
      {/* Üst sahne ışık huzmesi — Şampanya Altını (%15) */}
      <div
        className="aurora-beam-gold absolute -top-[22%] left-[8%] h-[62vh] w-[72vw] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(244, 201, 93, 0.16) 0%, rgba(244, 201, 93, 0.04) 48%, transparent 75%)',
        }}
      />

      {/* Sağ alt hareketli enerji huzmesi — Elektrik Limon (%12) */}
      <div
        className="aurora-beam-acid absolute -bottom-[18%] right-[4%] h-[52vh] w-[58vw] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(200, 255, 0, 0.12) 0%, rgba(200, 255, 0, 0.03) 50%, transparent 75%)',
        }}
      />

      {/* Sol orta sıvı krom yansıması (%12) */}
      <div
        className="aurora-beam-chrome absolute left-[-12%] top-[35%] h-[44vh] w-[42vw] rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(248, 245, 238, 0.11) 0%, transparent 70%)',
        }}
      />

      {/* İnce sahne plak/film dokusu (CSS noise, SVG feTurbulence kullanmaz) */}
      <div className="stage-grain-overlay absolute inset-0" />

      {/* Üstten ve alttan derinlik vinyeti */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, transparent 35%, rgba(8, 8, 10, 0.72) 100%)',
        }}
      />
    </div>
  );
});
