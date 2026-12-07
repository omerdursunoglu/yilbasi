import { useEffect, useState } from 'react';
import { Crown } from 'lucide-react';
import { resolveAvatarUrl } from '../../lib/avatarUpload.js';

interface VipAvatarBadgeProps {
  nickname: string;
  avatarColor?: string;
  avatarUrl?: string;
  isModeratorPlayer?: boolean;
  isMe?: boolean;
  isAfk?: boolean;
  isConnected?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const VIP_TONES = [
  { bg: '#FCE2EE', text: '#9E0E4F' },
  { bg: '#EAF4B6', text: '#243302' },
  { bg: '#E9EEF6', text: '#1E293B' },
  { bg: '#FFE7CE', text: '#693100' },
  { bg: '#DDF6EB', text: '#06472C' },
  { bg: '#F2E3FA', text: '#4B165C' },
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

export function VipAvatarBadge({
  nickname,
  avatarUrl,
  isModeratorPlayer,
  isMe,
  isAfk,
  isConnected = true,
  size = 'md',
}: VipAvatarBadgeProps) {
  const [imgError, setImgError] = useState(false);
  const resolvedUrl = resolveAvatarUrl(avatarUrl);

  useEffect(() => {
    setImgError(false);
  }, [resolvedUrl]);

  const tone =
    (isModeratorPlayer ? VIP_TONES[0] : VIP_TONES[getToneIndex(nickname)]) ?? VIP_TONES[0]!;
  const initials = getInitials(nickname);
  const showImage = Boolean(resolvedUrl) && !imgError;

  const sizeClasses =
    size === 'xs'
      ? 'h-6 w-6 rounded-full text-[9px]'
      : size === 'sm'
        ? 'h-8 w-8 rounded-full text-[11px]'
        : size === 'lg'
          ? 'h-12 w-12 rounded-2xl text-base'
          : 'h-9 w-9 rounded-full text-xs';

  return (
    <div className="relative inline-flex shrink-0 items-center">
      <div
        className={`flex items-center justify-center overflow-hidden font-display font-extrabold tracking-tight transition ${sizeClasses} ${
          !isConnected ? 'opacity-40 grayscale' : isAfk ? 'opacity-60' : ''
        } ${isMe ? 'ring-2 ring-[#C91868] ring-offset-2 ring-offset-white dark:ring-[#FF6BB0] dark:ring-offset-[#200E19]' : ''}`}
        style={{
          backgroundColor: tone.bg,
          color: tone.text,
        }}
      >
        {showImage ? (
          <img
            src={resolvedUrl}
            alt={nickname}
            className="h-full w-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>

      {isModeratorPlayer && (
        <span
          title="Ece — Sahne Sunucusu"
          className={`absolute -right-1 -top-1 flex items-center justify-center rounded-full bg-[#F5C43D] text-[#240B18] shadow-xs ${
            size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4'
          }`}
        >
          <Crown className={size === 'xs' ? 'h-2 w-2' : 'h-2.5 w-2.5'} strokeWidth={2.6} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
