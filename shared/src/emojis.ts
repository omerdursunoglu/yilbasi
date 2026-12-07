export interface EmojiKeyboardCategory {
  id: string;
  label: string;
  emojis: string[];
}

export const CURATED_EMOJI_KEYBOARD: EmojiKeyboardCategory[] = [
  {
    id: 'party',
    label: 'Yılbaşı & Manifest',
    emojis: ['🎉', '🥂', '🍾', '🎆', '🎇', '✨', '🪩', '💃', '🕺', '🔮', '🧿', '👑', '💎', '💫', '🎊', '🎈'],
  },
  {
    id: 'faces',
    label: 'Duygu & İfade',
    emojis: ['😂', '🥹', '😍', '🤩', '🥳', '😎', '🤯', '😱', '😭', '🤫', '😈', '👻', '👽', '🤖', '💔', '❤️‍🔥'],
  },
  {
    id: 'music-pop',
    label: 'Müzik & Sahne',
    emojis: ['🎤', '🎧', '🎵', '🎶', '🎸', '🎹', '🎬', '📺', '🍿', '📸', '📱', '🔥', '⚡', '🌟', '🏆', '🎭'],
  },
  {
    id: 'objects-travel',
    label: 'Hayat & Nesne',
    emojis: ['☕', '🍵', '🍕', '🍔', '🍓', '🍒', '✈️', '🚗', '🚀', '🏠', '💰', '💸', '🎁', '🔑', '⏰', '🌙'],
  },
  {
    id: 'nature-animals',
    label: 'Doğa & Hayvan',
    emojis: ['🦋', '🐱', '🐶', '🦁', '🐍', '🐉', '🌹', '🌸', '☀️', '❄️', '🌊', '🌈', '⛈️', '🍀', '🪐', '🧜‍♀️'],
  },
];

export const ALLOWED_EMOJI_SET = new Set<string>(
  CURATED_EMOJI_KEYBOARD.flatMap((cat) => cat.emojis)
);
