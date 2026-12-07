import crypto from 'node:crypto';

export interface AvatarEntry {
  id: string;
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
  data: Buffer;
  createdAt: number;
}

const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const AVATAR_ID_RE = /^[a-zA-Z0-9_-]{8,40}$/;

function hasValidMagicBytes(mime: AvatarEntry['mime'], buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export class AvatarStore {
  private readonly entries = new Map<string, AvatarEntry>();
  private readonly maxEntries: number;
  private readonly maxBytes: number;

  constructor(options: { maxEntries?: number; maxBytes?: number } = {}) {
    this.maxEntries = options.maxEntries ?? 500;
    this.maxBytes = options.maxBytes ?? 65_536;
  }

  saveFromDataUrl(
    dataUrl: string
  ): { ok: true; entry: AvatarEntry } | { ok: false; message: string } {
    if (typeof dataUrl !== 'string') {
      return { ok: false, message: 'Geçersiz görsel verisi.' };
    }

    const match = DATA_URL_RE.exec(dataUrl.trim());
    if (!match) {
      return {
        ok: false,
        message: 'Yalnızca JPEG, PNG veya WebP görselleri yüklenebilir.',
      };
    }

    const mime = match[1] as AvatarEntry['mime'];
    const base64 = match[2]!;
    const buffer = Buffer.from(base64, 'base64');

    if (buffer.length === 0 || buffer.length > this.maxBytes) {
      return {
        ok: false,
        message: 'Profil fotoğrafı boyutu çok büyük (maksimum 64 KB).',
      };
    }

    if (!hasValidMagicBytes(mime, buffer)) {
      return {
        ok: false,
        message: 'Görsel dosyası bozuk veya desteklenmeyen formatta.',
      };
    }

    const id = `av-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const entry: AvatarEntry = {
      id,
      mime,
      data: buffer,
      createdAt: Date.now(),
    };

    if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey) {
        this.entries.delete(oldestKey);
      }
    }

    this.entries.set(id, entry);
    return { ok: true, entry };
  }

  has(id: string): boolean {
    return AVATAR_ID_RE.test(id) && this.entries.has(id);
  }

  get(id: string): AvatarEntry | undefined {
    if (!AVATAR_ID_RE.test(id)) return undefined;
    return this.entries.get(id);
  }

  resolveUrl(avatarId: string | null | undefined): string | undefined {
    if (!avatarId || !this.has(avatarId)) return undefined;
    return `/api/avatar/${avatarId}`;
  }
}
