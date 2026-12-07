import { Crown } from 'lucide-react';

interface VipAvatarBadgeProps {
  nickname: string;
  avatarColor?: string;
  isModeratorPlayer?: boolean;
  isMe?: boolean;
  isAfk?: boolean;
  isConnected?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const VIP_TONES = [
  { bg: '#FDE2EE', border: '#C91868', text: '#8E0E48' },
  { bg: '#ECF5B8', border: '#87A110', text: '#243302' },
  { bg: '#EAEFF6', border: '#7B8CA3', text: '#1E293B' },
  { bg: '#FFE8D1', border: '#C25E00', text: '#5C2B00' },
  { bg: '#DCF8EC', border: '#0C7A4D', text: '#06472C' },
  { bg: '#F5E4FA', border: '#8B3AA3', text: '#4B165C' },
];

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'TP';
  const parts = clean.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts[1]?.[0] ?? '';
  if (first && second) {
    return `${first}${second}`.toLocaleUpperCase('tr-TR');
  }
  return clean.slice(0, 2).toLocaleUpperCase('tr-TR');
}

function getToneIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash % VIP_TONES.length;
}

/**
 * Her oyuncu için baş harflerinden oluşan tatlı Toz Pembe VIP Rozeti.
 */
export function VipAvatarBadge({
  nickname,
  isModeratorPlayer,
  isMe,
  isAfk,
  isConnected = true,
  size = 'md',
}: VipAvatarBadgeProps) {
  const defaultTone = { bg: '#FDE2EE', border: '#C91868', text: '#8E0E48' };
  const tone =
    (isModeratorPlayer ? VIP_TONES[0] : VIP_TONES[getToneIndex(nickname)]) ?? defaultTone;
  const initials = getInitials(nickname);
  const shapeVariant = getToneIndex(nickname) % 3;

  const sizeClasses =
    size === 'sm'
      ? 'h-8 w-8 rounded-xl text-[11px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-2xl text-base'
        : 'h-9 w-9 rounded-xl text-xs';

  return (
    <div className="relative inline-flex shrink-0 items-center">
      <div
        className={`relative flex items-center justify-center overflow-hidden font-display font-extrabold tracking-tight shadow-sm ${sizeClasses} ${
          !isConnected ? 'opacity-45 grayscale' : isAfk ? 'opacity-65' : ''
        }`}
        style={{
          backgroundColor: tone.bg,
          color: tone.text,
          border: `2px solid ${isMe ? '#C91868' : tone.border}`,
        }}
      >
        {shapeVariant === 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-2 h-4 w-4 rotate-45 opacity-35"
            style={{ backgroundColor: tone.border }}
          />
        )}
        {shapeVariant === 1 && (
          <span
            aria-hidden="true"
            className="absolute -bottom-2 -left-2 h-4 w-4 rounded-full opacity-30"
            style={{ backgroundColor: tone.border }}
          />
        )}
        {shapeVariant === 2 && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] opacity-55"
            style={{ backgroundColor: tone.border }}
          />
        )}

        <span className="relative z-10">{initials}</span>
      </div>

      {isModeratorPlayer && (
        <span
          title="Ece — Sahne Sunucusu"
          className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#F5C43D] text-[#240B18] shadow"
        >
          <Crown className="h-2.5 w-2.5" strokeWidth={2.6} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
