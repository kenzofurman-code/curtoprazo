import { useState } from 'react';
import type { ReactNode } from 'react';

export function PackageTextField({ label, value, placeholder, className, disabled, textarea = false, type = 'text', autoFocus = false, onCommit, onUnchangedBlur }: {
  label: string; value: string; placeholder?: string; className: string; disabled: boolean;
  textarea?: boolean; type?: 'text' | 'number'; autoFocus?: boolean; onCommit: (value: string) => Promise<boolean>; onUnchangedBlur?: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const inputProps = {
    'aria-label': label, value: draft ?? value, placeholder, className, disabled, autoFocus,
    onBlur: async (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const edited = event.currentTarget.value;
      if (draft === null && edited === value) {
        onUnchangedBlur?.();
        return;
      }
      if (await onCommit(edited)) setDraft(current => current === edited ? null : current);
    },
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(event.target.value)
  };

  return textarea ? <textarea {...inputProps} /> : (
    <input type={type} min={type === 'number' ? 0 : undefined} {...inputProps}
      onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
  );
}

export function PackageChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className={`size-4 shrink-0 motion-safe:transition-transform ${expanded ? 'rotate-180' : ''}`}>
      <path d="m6 9 6 6 6-6" />
    </svg>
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
