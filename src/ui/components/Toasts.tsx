import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CircleCheck, Undo2, X } from 'lucide-react';
import { create } from 'zustand';
import { t } from '../copy';
import { primaryButton, secondaryButton } from './buttons';

type Kind = 'info' | 'error' | 'undo' | 'sticky';
type Action = { label: string; run: () => void };
interface Item {
  id: number;
  text: string;
  kind: Kind;
  undo?: () => void;
  action?: Action; // an error toast can offer one other way to get the result; a sticky toast's primary button
  secondary?: Action; // a sticky toast's second button
  closeMs?: number; // an info toast's own time
}
interface ToastState {
  items: Item[];
  push(text: string, kind: Kind, undo?: () => void, action?: Action, extra?: Pick<Item, 'secondary' | 'closeMs'>): void;
  remove(id: number): void;
}
const MAX_TOASTS = 2;
let next = 0;
// Oldest first, so the newest sits at the bottom; at most 2 at a time (the oldest makes room).
const useToasts = create<ToastState>()((set) => ({
  items: [],
  push: (text, kind, undo, action, extra) =>
    set((s) => {
      if (kind === 'sticky' && s.items.some((x) => x.kind === 'sticky' && x.text === text)) return s; // one of each at a time
      const items = [...s.items, { id: next++, text, kind, undo, action, ...extra }];
      // The oldest makes room, but a sticky toast (a new version is ready) is never pushed out by other toasts.
      while (items.length > MAX_TOASTS) {
        const i = items.findIndex((x) => x.kind !== 'sticky');
        if (i < 0) break;
        items.splice(i, 1);
      }
      return { items };
    }),
  remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
}));

/** Success and info toast (DESIGN.md "System banners and toasts"): bottom left, newest at the bottom, closes after 5 s. */
export const toast = (text: string, closeMs?: number) => useToasts.getState().push(text, 'info', undefined, undefined, { closeMs });

/** Toast with no timer and one or two buttons (DEV-45: a new version is ready). Never pushed out by other toasts, never takes focus. */
/** Closes every toast at once (the pages never need it; tests do, because the store outlives a render). */
export const clearToasts = () => useToasts.setState({ items: [] });

/** Drops the Undo toasts: after Clear all data there is nothing left to undo. */
export const dropUndoToasts = () => useToasts.setState((s) => ({ items: s.items.filter((x) => x.kind !== 'undo') }));

export const toastSticky = (text: string, primary: Action | undefined, secondary?: Action) => useToasts.getState().push(text, 'sticky', undefined, primary, { secondary });
/** Error toast: role alert, stays until dismissed. It may carry one action (for example "Download .md" when a copy is blocked). */
export const toastError = (text: string, action?: { label: string; run: () => void }) => useToasts.getState().push(text, 'error', undefined, action);

/** Toast with an Undo action: stays 10 seconds (a timer bar shows the time left) and pauses while hovered or focused. */
export const toastUndo = (text: string, onUndo: () => void) => useToasts.getState().push(text, 'undo', onUndo);

const CLOSE_MS = 5000;
const UNDO_MS = 10_000;
const TICK_MS = 100;
const FADE_MS = 150;
const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Esc on the focused toast closes it; the page's own Esc (closing the panel) must not also fire.
const closeOnEsc = (close: () => void) => (e: React.KeyboardEvent) => {
  if (e.key !== 'Escape') return;
  e.stopPropagation();
  close();
};

function DismissButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={t('banner.dismiss')}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md hover:bg-surface-hover"
      onClick={onClick}
    >
      <X size={16} aria-hidden="true" />
    </button>
  );
}

function InfoToast({ text, leaving, close, ms }: { text: string; leaving: boolean; close: () => void; ms: number }) {
  const held = useRef(false);
  useEffect(() => {
    // Closes after 5 s, but never while hovered or focused.
    const timer = setInterval(() => !held.current && close(), ms);
    return () => clearInterval(timer);
  }, [close, ms]);
  return (
    <div
      data-toast
      onMouseEnter={() => (held.current = true)}
      onMouseLeave={() => (held.current = false)}
      onFocus={() => (held.current = true)}
      onBlur={() => (held.current = false)}
      onKeyDown={closeOnEsc(close)}
      className={`pointer-events-auto flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm ${leaving ? 'motion-safe:animate-[toast-out_150ms_ease-in_forwards]' : 'motion-safe:animate-[toast-in_150ms_ease-out]'}`}
    >
      <span className="min-w-0 flex-1">{text}</span>
      <DismissButton onClick={close} />
    </div>
  );
}

function StickyToast({ item, leaving, close }: { item: Item; leaving: boolean; close: () => void }) {
  const run = (a: Action) => () => {
    a.run();
    close();
  };
  return (
    <div
      data-toast
      onKeyDown={closeOnEsc(close)}
      className={`pointer-events-auto flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm ${leaving ? 'motion-safe:animate-[toast-out_150ms_ease-in_forwards]' : 'motion-safe:animate-[toast-in_150ms_ease-out]'}`}
    >
      <span className="min-w-0 flex-1">{item.text}</span>
      {item.secondary && (
        <button type="button" className={`${secondaryButton} h-7 px-2.5 text-[13px]`} onClick={run(item.secondary)}>
          {item.secondary.label}
        </button>
      )}
      {item.action && (
        <button type="button" className={`${primaryButton} h-7 px-2.5 text-[13px]`} onClick={run(item.action)}>
          {item.action.label}
        </button>
      )}
      <DismissButton onClick={close} />
    </div>
  );
}

function UndoToast({ text, leaving, close, onUndo }: { text: string; leaving: boolean; close: () => void; onUndo: () => void }) {
  const held = useRef(false);
  const used = useRef(0);
  const [left, setLeft] = useState(1);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const timer = setInterval(() => {
      if (held.current) return;
      used.current += TICK_MS;
      setLeft(Math.max(0, 1 - used.current / UNDO_MS));
      if (used.current >= UNDO_MS) closeRef.current();
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <div
      data-toast
      onMouseEnter={() => (held.current = true)}
      onMouseLeave={() => (held.current = false)}
      onFocus={() => (held.current = true)}
      onBlur={() => (held.current = false)}
      onKeyDown={closeOnEsc(close)}
      className={`pointer-events-auto relative flex items-center gap-3 overflow-hidden rounded-lg border border-border bg-card px-4 py-3 text-sm ${leaving ? 'motion-safe:animate-[toast-out_150ms_ease-in_forwards]' : 'motion-safe:animate-[toast-in_150ms_ease-out]'}`}
    >
      <CircleCheck size={16} aria-hidden="true" className="shrink-0 text-status-stable" />
      <span className="min-w-0 flex-1">{text}</span>
      <button
        type="button"
        className={`${secondaryButton} h-7 px-2.5 text-[13px]`}
        onClick={() => {
          onUndo();
          close();
        }}
      >
        <Undo2 size={14} aria-hidden="true" />
        {t('toast.undo')}
      </button>
      <DismissButton onClick={close} />
      <span data-timer aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-primary" style={{ transform: `scaleX(${left})` }} />
    </div>
  );
}

/** The status region of one toast. It is rendered empty and its content follows on the next effect, so a screen reader sees the region before the text. */
export function LiveToast({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <div role="status" aria-live="polite">
      {ready ? children : null}
    </div>
  );
}

export function Toasts() {
  const items = useToasts((s) => s.items);
  const remove = useToasts((s) => s.remove);
  const [leaving, setLeaving] = useState<number[]>([]);
  const dismiss = (id: number) => {
    if (reducedMotion()) return remove(id);
    setLeaving((l) => [...l, id]);
    setTimeout(() => {
      remove(id);
      setLeaving((l) => l.filter((x) => x !== id));
    }, FADE_MS);
  };
  // Bottom left on desktop, full width on phones. The box lets clicks through; each toast takes them back.
  return (
    <div data-toasts className="pointer-events-none fixed bottom-4 left-4 z-50 flex w-[480px] max-w-[calc(100%-32px)] flex-col gap-2 max-sm:inset-x-4 max-sm:w-auto max-sm:max-w-none">
      {items.map((x) =>
        x.kind === 'error' ? (
          <div key={x.id} role="alert" onKeyDown={closeOnEsc(() => dismiss(x.id))} className="pointer-events-auto flex items-center gap-3 rounded-lg border border-danger-border bg-diff-del px-4 py-3 text-sm motion-safe:animate-[toast-in_150ms_ease-out]">
            <span className="min-w-0 flex-1">{x.text}</span>
            {x.action && (
              <button
                type="button"
                className={`${secondaryButton} h-7 px-2.5 text-[13px]`}
                onClick={() => {
                  x.action!.run();
                  dismiss(x.id);
                }}
              >
                {x.action.label}
              </button>
            )}
            <DismissButton onClick={() => dismiss(x.id)} />
          </div>
        ) : x.kind === 'undo' ? (
          <LiveToast key={x.id}>
            <UndoToast text={x.text} leaving={leaving.includes(x.id)} close={() => dismiss(x.id)} onUndo={x.undo!} />
          </LiveToast>
        ) : x.kind === 'sticky' ? (
          <LiveToast key={x.id}>
            <StickyToast item={x} leaving={leaving.includes(x.id)} close={() => dismiss(x.id)} />
          </LiveToast>
        ) : (
          <LiveToast key={x.id}>
            <InfoToast text={x.text} leaving={leaving.includes(x.id)} close={() => dismiss(x.id)} ms={x.closeMs ?? CLOSE_MS} />
          </LiveToast>
        ),
      )}
    </div>
  );
}
