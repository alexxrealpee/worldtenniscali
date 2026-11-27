import { AlertTriangle } from 'lucide-react';
import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocurrió un error inesperado.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border-[1.5px] border-black rounded-xl p-6 space-y-4">
            <div className="h-10 w-10 rounded-lg bg-[#00FF00] border border-black flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-black" />
            </div>
            <h1 className="font-display text-lg font-bold uppercase text-black">
              Error de Sincronización
            </h1>
            <p className="text-xs text-[#5E5E5E] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 rounded-lg border border-black bg-black text-[#00FF00] font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer"
            >
              Recargar Tienda
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
