import { memo } from 'react';

/**
 * Toz Pembe Stüdyo Ortamı:
 * Yumuşak toz pembe tuval (karanlık modda kadife vişne gece stüdyosu) üzerinde
 * hafif fıstık yeşili ve şeker pembesi stüdyo ışığı.
 */
export const AuroraStage = memo(function AuroraStage() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#FDF4F8] via-[#FBE9F2] to-[#F5D3E4] dark:from-[#1A0914] dark:via-[#13070F] dark:to-[#1D0A17]"
    >
      <div
        className="blush-orb-1 absolute -top-[20%] left-[8%] h-[56vh] w-[66vw] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(236, 82, 152, 0.18) 0%, rgba(247, 184, 212, 0.08) 55%, transparent 78%)',
        }}
      />

      <div
        className="blush-orb-2 absolute -bottom-[16%] right-[4%] h-[46vh] w-[50vw] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(197, 223, 58, 0.16) 0%, rgba(197, 223, 58, 0.04) 55%, transparent 78%)',
        }}
      />

      <div
        className="absolute left-1/2 top-0 h-[36vh] w-[80vw] -translate-x-1/2 rounded-full blur-[110px] dark:hidden"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(255, 255, 255, 0.72) 0%, transparent 72%)',
        }}
      />

      <div
        className="absolute left-1/2 top-0 hidden h-[36vh] w-[80vw] -translate-x-1/2 rounded-full blur-[110px] dark:block"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(201, 24, 104, 0.16) 0%, transparent 72%)',
        }}
      />
    </div>
  );
});
