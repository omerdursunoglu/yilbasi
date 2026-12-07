import { useCallback, useEffect, useState } from 'react';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function useFullscreen() {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(() =>
    Boolean(getNativeFullscreenElement())
  );
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);

  const isFullscreen = isNativeFullscreen || isPseudoFullscreen;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncNative = () => {
      const active = Boolean(getNativeFullscreenElement());
      setIsNativeFullscreen(active);
      if (active) {
        setIsPseudoFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', syncNative);
    document.addEventListener('webkitfullscreenchange', syncNative);
    return () => {
      document.removeEventListener('fullscreenchange', syncNative);
      document.removeEventListener('webkitfullscreenchange', syncNative);
    };
  }, []);

  useEffect(() => {
    if (!isPseudoFullscreen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPseudoFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPseudoFullscreen]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('is-stage-fullscreen', isFullscreen);
    return () => {
      document.documentElement.classList.remove('is-stage-fullscreen');
    };
  }, [isFullscreen]);

  const enterFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return;
    const el = document.documentElement as FullscreenElement;
    const doc = document as FullscreenDocument;
    const canTryNative =
      (typeof el.requestFullscreen === 'function' && doc.fullscreenEnabled !== false) ||
      (typeof el.webkitRequestFullscreen === 'function' && doc.webkitFullscreenEnabled !== false);

    if (canTryNative) {
      try {
        const reqPromise =
          typeof el.requestFullscreen === 'function'
            ? el.requestFullscreen({ navigationUI: 'hide' })
            : el.webkitRequestFullscreen?.();
        if (reqPromise && typeof (reqPromise as Promise<unknown>).then === 'function') {
          await Promise.race([
            reqPromise,
            new Promise<void>((resolve) => setTimeout(resolve, 400)),
          ]);
        }
        if (getNativeFullscreenElement()) {
          setIsNativeFullscreen(true);
          setIsPseudoFullscreen(false);
          return;
        }
      } catch {
        // iOS Safari veya tarayıcı kısıtlamasında odak/tam ekran düzenine geç
      }
    }

    setIsPseudoFullscreen(true);
  }, []);

  const exitFullscreen = useCallback(async () => {
    setIsPseudoFullscreen(false);
    if (typeof document === 'undefined') return;
    const doc = document as FullscreenDocument;
    if (getNativeFullscreenElement()) {
      try {
        if (typeof document.exitFullscreen === 'function') {
          await document.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Çıkış hatasını sessizce yoksay
      }
    }
    setIsNativeFullscreen(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void exitFullscreen();
    } else {
      void enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  return {
    isFullscreen,
    isNativeFullscreen,
    isPseudoFullscreen,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
