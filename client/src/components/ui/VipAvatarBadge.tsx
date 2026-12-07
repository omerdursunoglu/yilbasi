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
  { bg: '#261F10', border: '#F4C95D', text: '#F4C95D' },
  { bg: '#1B2210', border: '#C8FF00', text: '#C8FF00' },
  { bg: '#1A1C22', border: '#E6E2D8', text: '#F8F5EE' },
  { bg: '#23161A', border: '#FF6B84', text: '#FF9CAE' },
  { bg: '#12221D', border: '#22E58B', text: '#22E58B' },
  { bg: '#221B14', border: '#E59F52', text: '#F7C286' },
];

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'VP';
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
 * Her oyuncu için isminin baş harflerinden oluşan özgün renkli & geometrik VIP Sahne Kartı (Avatar Rozeti).
 */
export function VipAvatarBadge({
  nickname,
  isModeratorPlayer,
  isMe,
  isAfk,
  isConnected = true,
  size = 'md',
}: VipAvatarBadgeProps) {
  const defaultTone = { bg: '#261F10', border: '#F4C95D', text: '#F4C95D' };
  const tone =
    (isModeratorPlayer ? VIP_TONES[0] : VIP_TONES[getToneIndex(nickname)]) ?? defaultTone;
  const initials = getInitials(nickname);
  const shapeVariant = getToneIndex(nickname) % 3;

  const sizeClasses =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg text-[11px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl text-base'
        : 'h-9 w-9 rounded-xl text-xs';

  return (
    <div className="relative inline-flex shrink-0 items-center">
      <div
        className={`relative flex items-center justify-center overflow-hidden font-display font-extrabold tracking-tight ${sizeClasses} ${
          !isConnected ? 'opacity-45 grayscale' : isAfk ? 'opacity-65' : ''
        }`}
        style={{
          backgroundColor: tone.bg,
          color: tone.text,
          border: `1.5px solid ${isMe ? '#C8FF00' : tone.border}`,
        }}
      >
        {/* Geometrik VIP bilet aksanı */}
        {shapeVariant === 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-2 h-4 w-4 rotate-45 opacity-30"
            style={{ backgroundColor: tone.border }}
          />
        )}
        {shapeVariant === 1 && (
          <span
            aria-hidden="true"
            className="absolute -bottom-2 -left-2 h-4 w-4 rounded-full opacity-25"
            style={{ backgroundColor: tone.border }}
          />
        )}
        {shapeVariant === 2 && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] opacity-55"
            style={{ backgroundColor: tone.border }}
          />
        )}

        <span className="relative z-10">{initials}</span>
      </div>

      {isModeratorPlayer && (
        <span
          title="Ece — Sahne Moderatörü"
          className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#F4C95D] text-[#08080A] shadow"
        >
          <Crown className="h-2.5 w-2.5" strokeWidth={2.6} />
        </span>
      )}
    </div>
  );
}
