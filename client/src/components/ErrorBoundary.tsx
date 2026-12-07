import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string | null;
}

/**
 * Beklenmeyen arayüz hatalarında beyaz ekran yerine kurtarma ekranı gösterir.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, message: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message = error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.';
    return { hasError: true, message };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught error:', error, info);
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FCE9F2] p-6 text-center text-[#240B18] dark:bg-[#13070F] dark:text-[#FCEEF5]">
        <div className="stage-surface w-full max-w-md rounded-3xl p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0F3] text-[#C81E3D] dark:bg-[#43121E] dark:text-[#FDA4AF]">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#240B18] dark:text-[#FCEEF5]">
            Sahne Yüklenemedi
          </h1>
          <p className="mt-2 text-sm font-semibold text-[#5F2F48] dark:text-[#DAB5C9]">
            Geçici bir görüntüleme hatası oluştu. Sayfayı yenileyerek kaldığın yerden devam edebilirsin.
          </p>
          {this.state.message && (
            <p className="font-scoreboard mt-3 rounded-xl bg-[#FDF0F6] px-3 py-2 text-[11px] font-bold text-[#7D4B65] dark:bg-[#2B1422] dark:text-[#B488A0]">
              {this.state.message}
            </p>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C91868] px-5 text-sm font-extrabold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#AD1258] active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Sayfayı Yenile</span>
          </button>
        </div>
      </div>
    );
  }
}
