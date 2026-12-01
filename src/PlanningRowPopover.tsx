import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export default function PlanningRowPopover({ id, anchor, title, children, onClose }: {
  id: string;
  anchor: HTMLButtonElement;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const panel = ref.current!;
    const position = () => {
      const { left, right, top, bottom } = anchor.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      const gap = 6;
      const margin = 8;
      const side = left + panel.offsetWidth + margin > width ? right - panel.offsetWidth : left;
      panel.style.left = `${Math.max(margin, side)}px`;
      const below = bottom + gap;
      const above = top - gap - panel.offsetHeight;
      const vertical = below + panel.offsetHeight + margin > height && above >= margin ? above : below;
      panel.style.top = `${Math.max(margin, Math.min(vertical, height - panel.offsetHeight - margin))}px`;
    };

    if (!panel.matches(':popover-open')) panel.showPopover({ source: anchor });
    position();
    const focusTarget = panel.querySelector<HTMLElement>('[data-initial-focus]') || panel;
    focusTarget.focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    observer.observe(panel);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [anchor]);

  return (
    <div
      ref={ref}
      id={id}
      popover="auto"
      role="dialog"
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      onToggle={event => { if (event.newState === 'closed') onClose(); }}
      className="fixed inset-auto m-0 w-80 max-w-[calc(100vw-1rem)] max-h-[min(24rem,calc(100dvh-1rem))] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 text-slate-800 shadow-md outline-none"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 id={`${id}-title`} className="text-sm font-bold">{title}</h3>
        <button type="button" onClick={() => ref.current?.hidePopover()} aria-label="Fechar" className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-lg leading-none text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-600">×</button>
      </div>
      {children}
    </div>
  );
}
