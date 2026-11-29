import React from 'react';

interface NLoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  text?: string;
  theme?: 'dark' | 'light';
  className?: string;
}

export default function NLoadingSpinner({
  size = 'md',
  text,
  theme = 'light',
  className = ''
}: NLoadingSpinnerProps) {
  const sizeMap = {
    sm: { box: 'w-7 h-7', font: 'text-sm font-black', dot: 'w-1 h-1' },
    md: { box: 'w-10 h-10', font: 'text-xl font-black', dot: 'w-1.5 h-1.5' },
    lg: { box: 'w-14 h-14', font: 'text-3xl font-black', dot: 'w-2 h-2' },
    xl: { box: 'w-20 h-20', font: 'text-5xl font-black', dot: 'w-2.5 h-2.5' }
  };

  const currentSize = sizeMap[size] || sizeMap.md;
  const isDark = theme === 'dark';

  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`}>
      <style>{`
        @keyframes pulseLetterN {
          0%, 100% {
            transform: scale(1);
            opacity: 1;
            filter: drop-shadow(0 0 8px rgba(245, 158, 11, 0.7));
          }
          50% {
            transform: scale(1.18);
            opacity: 0.85;
            filter: drop-shadow(0 0 18px rgba(217, 119, 6, 0.95));
          }
        }
        @keyframes glowBorderN {
          0%, 100% {
            border-color: rgba(245, 158, 11, 0.3);
            box-shadow: 0 0 10px rgba(245, 158, 11, 0.2);
          }
          50% {
            border-color: rgba(245, 158, 11, 0.9);
            box-shadow: 0 0 20px rgba(245, 158, 11, 0.5);
          }
        }
        .animate-letter-n {
          animation: pulseLetterN 1.4s ease-in-out infinite;
        }
        .animate-glow-border {
          animation: glowBorderN 1.4s ease-in-out infinite;
        }
      `}</style>

      {/* Kontainer Huruf N Animasi */}
      <div className={`relative flex items-center justify-center rounded-2xl border-2 animate-glow-border ${currentSize.box} ${
        isDark ? 'bg-slate-900/90 border-amber-500/40 text-amber-400' : 'bg-amber-50 border-amber-400/50 text-amber-600'
      }`}>
        {/* Huruf N Utama */}
        <span className={`select-none tracking-tighter animate-letter-n font-black ${currentSize.font} ${
          isDark ? 'text-amber-400' : 'text-amber-500'
        }`}>
          N
        </span>

        {/* Titik aksen glow oranye */}
        <span className={`absolute -top-1 -right-1 rounded-full bg-amber-500 animate-ping ${currentSize.dot}`} />
      </div>

      {text && (
        <span className={`text-xs font-semibold tracking-wide ${
          isDark ? 'text-slate-300' : 'text-slate-500'
        }`}>
          {text}
        </span>
      )}
    </div>
  );
}
