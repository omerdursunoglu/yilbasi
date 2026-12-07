const STORAGE_CACHED_AVATAR = 'yilbasi2027_cached_avatar';

export interface CachedAvatar {
  dataUrl: string;
  avatarId?: string;
}

export function readCachedAvatar(): CachedAvatar | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHED_AVATAR);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedAvatar> | null;
    if (!parsed || typeof parsed.dataUrl !== 'string' || !parsed.dataUrl.startsWith('data:image/')) {
      return null;
    }
    return {
      dataUrl: parsed.dataUrl,
      avatarId: typeof parsed.avatarId === 'string' && parsed.avatarId.length > 0 ? parsed.avatarId : undefined,
    };
  } catch {
    return null;
  }
}

export function writeCachedAvatar(cached: CachedAvatar): void {
  try {
    window.localStorage.setItem(STORAGE_CACHED_AVATAR, JSON.stringify(cached));
  } catch {
    // localStorage dolu veya devre dışıysa sessizce devam et
  }
}

export function clearCachedAvatar(): void {
  try {
    window.localStorage.removeItem(STORAGE_CACHED_AVATAR);
  } catch {
    // localStorage devre dışıysa sessizce devam et
  }
}

export function resolveAvatarUrl(avatarUrl?: string | null): string | undefined {
  if (!avatarUrl) return undefined;
  if (avatarUrl.startsWith('data:') || avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://')) {
    return avatarUrl;
  }
  const apiBase = import.meta.env.VITE_API_URL ?? '';
  return `${apiBase}${avatarUrl}`;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Görsel okunamadı. Lütfen farklı bir fotoğraf seçin.'));
    };
    img.src = objectUrl;
  });
}

function renderSquareDataUrl(img: HTMLImageElement, size: number, quality: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tarayıcı görsel işleme desteği bulunamadı.');
  }

  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  const side = Math.min(srcWidth, srcHeight);
  const sx = Math.max(0, Math.floor((srcWidth - side) / 2));
  const sy = Math.max(0, Math.floor((srcHeight - side) / 2));

  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function uploadAvatarDataUrl(dataUrl: string): Promise<{
  avatarId: string;
  avatarUrl: string;
  previewUrl: string;
}> {
  const apiBase = import.meta.env.VITE_API_URL ?? '';
  const res = await fetch(`${apiBase}/api/avatar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl }),
  });

  const json = (await res.json().catch(() => null)) as
    | { ok?: boolean; avatarId?: string; avatarUrl?: string; message?: string }
    | null;

  if (!res.ok || !json?.ok || !json.avatarId || !json.avatarUrl) {
    throw new Error(json?.message ?? 'Fotoğraf yüklenemedi. Lütfen tekrar deneyin.');
  }

  writeCachedAvatar({ dataUrl, avatarId: json.avatarId });

  return {
    avatarId: json.avatarId,
    avatarUrl: json.avatarUrl,
    previewUrl: dataUrl,
  };
}

export async function ensureCachedAvatarUploaded(
  dataUrl: string,
  currentAvatarId?: string
): Promise<string | undefined> {
  const apiBase = import.meta.env.VITE_API_URL ?? '';
  if (currentAvatarId) {
    try {
      const checkRes = await fetch(`${apiBase}/api/avatar/${encodeURIComponent(currentAvatarId)}`, {
        method: 'HEAD',
      });
      if (checkRes.ok) {
        return currentAvatarId;
      }
    } catch {
      // Sunucu kontrolü başarısızsa yeniden yüklemeyi dene
    }
  }

  try {
    const uploaded = await uploadAvatarDataUrl(dataUrl);
    return uploaded.avatarId;
  } catch {
    return undefined;
  }
}

export async function compressAndUploadAvatar(file: File): Promise<{
  avatarId: string;
  avatarUrl: string;
  previewUrl: string;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen yalnızca görsel dosyası (JPEG, PNG, WebP) seçin.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Seçilen dosya 15 MB’dan küçük olmalıdır.');
  }

  const img = await loadImageFromFile(file);
  let dataUrl = renderSquareDataUrl(img, 160, 0.84);
  if (dataUrl.length > 70_000) {
    dataUrl = renderSquareDataUrl(img, 128, 0.68);
  }

  return uploadAvatarDataUrl(dataUrl);
}
