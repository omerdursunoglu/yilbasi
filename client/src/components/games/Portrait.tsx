import type { Role } from '@yilbasi/shared';
const colors = {
  Vampir: ['#ff816b', '#8c153b', '#ecd5e9'],
  Şifacı: ['#92f0c8', '#137470', '#efad82'],
  Kâhin: ['#cab1ff', '#593fa0', '#b96b53'],
  Köylü: ['#ffe293', '#a7472d', '#ffd1a2'],
};
export function Portrait({ role }: { role: Role }) {
  const [sky, coat, skin] = colors[role],
    ink = '#211930';
  const vampire = role === 'Vampir',
    seer = role === 'Kâhin',
    healer = role === 'Şifacı';
  return (
    <svg width="116" height="126" viewBox="0 0 120 130" aria-label={role} role="img">
      <circle cx="60" cy="62" r="54" fill={sky} />
      <circle cx="60" cy="62" r="49" fill="none" stroke={ink} strokeDasharray="1 4" />
      <path fill={ink} d="M16 108Q25 86 36 85Q5 12 60 12Q115 12 84 85Q99 88 104 108Q60 143 16 108" />
      <path fill={coat} d="M20 108Q34 81 60 84Q86 81 100 108Q60 138 20 108" />
      {vampire && <path fill={ink} d="M60 119L8 69L60 83L112 69Z" />}
      <path
        fill={skin}
        d="M31 56L20 50Q21 70 33 69Q39 90 60 94Q81 90 87 69Q99 70 100 50L89 56L85 36H35Z"
      />
      <path fill="#c44b54" opacity=".36" d="M35 68l14 2-9 5zm50 0-14 2 9 5z" />
      {[44, 76].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="60" rx="4" ry="6" fill={vampire ? '#b50932' : ink} />
          <circle cx={x + 1} cy="58" r="1.6" fill="white" />
        </g>
      ))}
      <path
        fill="none"
        stroke={ink}
        strokeWidth="3"
        strokeLinecap="round"
        d={
          vampire
            ? 'M36 49l14 5m20 0 14-5M52 76q8 4 16 0'
            : 'M38 51q6-5 12-1m20 0q6-4 12 1M54 77q6 5 12 0'
        }
      />
      {vampire ? <path fill="white" d="M53 77l3 8 2-7m9-1-3 8-2-7" /> : null}
      {vampire ? (
        <path fill={ink} d="M30 61Q22 13 60 14Q97 12 90 61L79 31L60 49L41 31Z" />
      ) : seer ? (
        <>
          <path fill={coat} d="M21 74Q10 25 60 3Q110 25 99 74Q94 44 60 35Q26 44 21 74" />
          <path fill={sky} d="M46 25Q60 9 74 25Q60 41 46 25" />
          <circle cx="60" cy="25" r="5" fill={ink} />
        </>
      ) : healer ? (
        <>
          <path fill="#fff6dc" d="M29 43L23 20Q60 2 97 20L91 43Q60 32 29 43" />
          <path fill={coat} d="M56 16h8v6h6v8h-6v6h-8v-6h-6v-8h6Z" />
        </>
      ) : (
        <path fill={coat} d="M12 45L27 30L34 10Q60 5 86 10L93 30L108 45Q60 35 12 45" />
      )}
      <path fill={sky} stroke={ink} strokeWidth="3" d="M60 94l9 10-9 11-9-11Z" />
    </svg>
  );
}
