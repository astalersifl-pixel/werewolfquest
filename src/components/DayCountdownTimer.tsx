import React, { useEffect, useState } from 'react';
import { AlertTriangle, Clock } from 'lucide-react';

interface DayCountdownTimerProps {
  dayEndsAt: number;
  totalDurationSec: number;
  serverNow?: number;
  cycle: number;
}

const RADIUS = 23;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const DayCountdownTimer: React.FC<DayCountdownTimerProps> = ({
  dayEndsAt,
  totalDurationSec,
  serverNow,
  cycle,
}) => {
  const [syncedOffset, setSyncedOffset] = useState<number>(() =>
    serverNow !== undefined ? serverNow - Date.now() : 0
  );

  useEffect(() => {
    if (serverNow !== undefined) {
      setSyncedOffset(serverNow - Date.now());
    } else {
      setSyncedOffset(0);
    }
  }, [serverNow, dayEndsAt]);

  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, dayEndsAt - (Date.now() + syncedOffset))
  );

  useEffect(() => {
    const update = () => {
      setRemainingMs(Math.max(0, dayEndsAt - (Date.now() + syncedOffset)));
    };
    update();
    const timer = window.setInterval(update, 200);
    return () => window.clearInterval(timer);
  }, [dayEndsAt, syncedOffset]);

  const totalMs = Math.max(1000, totalDurationSec * 1000);
  const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
  const strokeDashoffset = CIRCUMFERENCE * (1 - ratio);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formatted = `${mins}:${String(secs).padStart(2, '0')}`;
  const isUrgent = remainingSec <= 15;

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
        isUrgent
          ? 'bg-red-950/45 border-red-400/50'
          : 'bg-[#2a201a] border-amber-400/35'
      }`}
      role="timer"
      aria-live="off"
      aria-label={`昼の会議残り時間 ${formatted}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {/* Circular Countdown SVG Ring */}
        <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
          <svg
            className="w-14 h-14 -rotate-90"
            viewBox="0 0 56 56"
            aria-hidden="true"
          >
            <circle
              cx="28"
              cy="28"
              r={RADIUS}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="4.5"
            />
            <circle
              cx="28"
              cy="28"
              r={RADIUS}
              fill="none"
              stroke={isUrgent ? '#f87171' : '#f59e0b'}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-200 ease-linear"
            />
          </svg>
          <span
            className={`absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold ${
              isUrgent ? 'text-red-300' : 'text-amber-200'
            }`}
          >
            {formatted}
          </span>
        </div>

        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            {isUrgent ? (
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span className={isUrgent ? 'text-red-200' : 'text-amber-200'}>
              {cycle}日目 昼の会議 · {isUrgent ? 'まもなく終了' : '議論タイム'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">
            残り時間が 0:00 になると自動的に夜のターンへ移行します
          </p>
        </div>
      </div>

      <div className="text-right shrink-0 hidden sm:block">
        <div
          className={`font-mono-num text-lg font-bold ${
            isUrgent ? 'text-red-300' : 'text-white'
          }`}
        >
          {remainingSec}秒
        </div>
        <div className="text-[11px] text-slate-400 font-mono-num">
          / {totalDurationSec}秒
        </div>
      </div>
    </div>
  );
};
