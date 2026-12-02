import { useState } from 'react';
import type { ReactNode } from 'react';

export function PackageChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className={`size-4 shrink-0 motion-safe:transition-transform ${expanded ? 'rotate-180' : ''}`}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function PackagePercentControls({ label, percentage, uniform, disabled, onChange }: {
  label: string; percentage: string; uniform: number | null; disabled: boolean; onChange: (percent: number) => void;
}) {
  return (
    <div role="group" aria-label={`${label} do pacote`} className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-[11px] leading-none">
        <span className="font-semibold text-slate-700">{label}</span>
        <output aria-label={`${label} ponderado do pacote`} className="font-bold tabular-nums text-slate-900">{percentage}</output>
      </div>
      <div className="flex gap-1">
        {[25, 50, 75, 100].map(value => (
          <button key={value} type="button" aria-label={`${label} de ${value}% para todos os serviços`} aria-pressed={uniform === value}
            disabled={disabled} onClick={() => onChange(value)}
            className={`size-7 rounded-full border text-[9px] font-bold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 disabled:opacity-60 ${uniform === value
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 enabled:cursor-pointer enabled:hover:border-indigo-300 enabled:hover:bg-indigo-50'}`}>
            {value}%
          </button>
        ))}
      </div>
    </div>
  );
}

export function DrawerPackage({ name, floor, total, selected, onSelect, children }: {
  name: string; floor: string; total: number; selected: number; onSelect: (checked: boolean) => void; children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <input type="checkbox" aria-label={`Selecionar pacote ${name}, ${floor}`} checked={selected === total}
          ref={element => { if (element) element.indeterminate = selected > 0 && selected < total; }}
          onChange={event => onSelect(event.target.checked)}
          className="size-4 shrink-0 cursor-pointer accent-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" />
        <button type="button" aria-expanded={expanded} aria-label={`Serviços de ${name}, ${floor}`} onClick={() => setExpanded(value => !value)}
          className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-md p-1 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600">
          <span className="min-w-0">
            <span className="block break-words text-xs font-bold text-slate-800">{name}</span>
            <span className="block text-[11px] text-slate-600">{floor} · {selected}/{total} selecionados</span>
          </span>
          <PackageChevron expanded={expanded} />
        </button>
      </div>
      {expanded && <div className="space-y-1 border-t border-slate-100 px-2 py-1.5 pl-7">{children}</div>}
    </div>
  );
}
