import { useEffect, useState } from 'react';

interface CountdownProps {
  targetDateIso?: string;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  arrived: boolean;
}

function computeRemaining(targetIso: string): TimeRemaining {
  const target = new Date(`${targetIso}T18:00:00`).getTime();
  const diff = target - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, arrived: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, arrived: false };
}

export function Countdown({ targetDateIso = '2026-12-19' }: CountdownProps) {
  const [remaining, setRemaining] = useState<TimeRemaining>(() =>
    computeRemaining(targetDateIso)
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setRemaining(computeRemaining(targetDateIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetDateIso]);

  if (remaining.arrived) {
    return (
      <div className="border-t border-b border-[#33231F]/15 py-4">
        <p className="font-serif text-xl italic text-[#641F2B]">
          The evening has arrived — 19 December 2026.
        </p>
      </div>
    );
  }

  const units = [
    { label: 'Days', value: String(remaining.days).padStart(2, '0') },
    { label: 'Hours', value: String(remaining.hours).padStart(2, '0') },
    { label: 'Minutes', value: String(remaining.minutes).padStart(2, '0') },
    { label: 'Seconds', value: String(remaining.seconds).padStart(2, '0') },
  ];

  return (
    <div
      className="grid grid-cols-4 border-y border-[#33231F]/15 py-4 divide-x divide-[#33231F]/12"
      aria-label="Countdown to 19 December 2026"
    >
      {units.map((u) => (
        <div key={u.label} className="px-2 sm:px-4 first:pl-0 last:pr-0">
          <div className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-[#33231F] tabular-nums">
            {u.value}
          </div>
          <div className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-[#33231F]/65">
            {u.label}
          </div>
        </div>
      ))}
    </div>
  );
}
