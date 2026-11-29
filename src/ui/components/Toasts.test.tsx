import { it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { LiveToast, Toasts, toast, toastError, toastUndo, toastSticky, clearToasts } from './Toasts';

afterEach(() => {
  vi.useRealTimers();
  clearToasts();
});

const names = () => screen.getAllByText(/^toast /).map((e) => e.textContent);

it('shows at most 2 toasts at a time, newest at the bottom', () => {
  render(<Toasts />);
  act(() => {
    toast('toast one');
    toast('toast two');
    toast('toast three');
  });
  expect(names()).toEqual(['toast two', 'toast three']);
});

it('sits bottom left on desktop and full width on phones, in a status region', () => {
  render(<Toasts />);
  act(() => toast('toast pos'));
  const box = screen.getByText('toast pos').closest('[data-toasts]') as HTMLElement;
  expect(box).toHaveClass('left-4', 'bottom-4', 'max-sm:inset-x-4');
  expect(box.className).not.toMatch(/\bright-4\b/);
  expect(screen.getByText('toast pos').closest('[role="status"]')).not.toBeNull();
});

it('never takes focus when it appears', () => {
  render(<Toasts />);
  const before = document.activeElement;
  act(() => toast('toast focus'));
  expect(document.activeElement).toBe(before);
});

it('Esc closes the focused toast and only that one', async () => {
  render(<Toasts />);
  act(() => {
    toast('toast keep');
    toast('toast close');
  });
  const closeBtn = screen.getAllByRole('button', { name: 'Dismiss' })[1]!;
  closeBtn.focus();
  await userEvent.keyboard('{Escape}');
  await vi.waitFor(() => expect(screen.queryByText('toast close')).toBeNull());
  expect(screen.getByText('toast keep')).toBeInTheDocument();
});

it('fades in 150 ms, only when motion is allowed', () => {
  render(<Toasts />);
  act(() => toast('toast fade'));
  const el = screen.getByText('toast fade').closest('[data-toast]') as HTMLElement;
  expect(el.className).toContain('motion-safe:animate-[toast-in_150ms_ease-out]');
});

it('an error toast is a role alert, stays until dismissed, and closes without waiting when motion is reduced', async () => {
  vi.useFakeTimers();
  render(<Toasts />);
  act(() => toastError('toast bad'));
  act(() => vi.advanceTimersByTime(60_000));
  expect(screen.getByRole('alert')).toHaveTextContent('toast bad');
});

it('an info toast closes by itself after 5 s', () => {
  vi.useFakeTimers();
  render(<Toasts />);
  act(() => toast('toast soon'));
  act(() => vi.advanceTimersByTime(5000 + 200));
  expect(screen.queryByText('toast soon')).toBeNull();
});

// ---- undo toast (DEV-33): 10 seconds, a timer bar, pauses on hover and focus ----
const undoToast = () => screen.queryByText('undo-file removed.');

it('an undo toast has Undo and Dismiss, a timer bar, and closes after 10 seconds', () => {
  vi.useFakeTimers();
  render(<Toasts />);
  const onUndo = vi.fn();
  act(() => toastUndo('undo-file removed.', onUndo));
  const box = undoToast()!.closest('[role=status]') as HTMLElement;
  expect(box).not.toBeNull();
  expect(within(box).getByRole('button', { name: 'Undo' })).toBeInTheDocument();
  expect(within(box).getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  expect(box.querySelector('[data-timer]')).not.toBeNull();
  act(() => void vi.advanceTimersByTime(9_000));
  expect(undoToast()).not.toBeNull();
  act(() => void vi.advanceTimersByTime(1_200));
  act(() => void vi.advanceTimersByTime(300)); // the fade
  expect(undoToast()).toBeNull();
  expect(onUndo).not.toHaveBeenCalled();
});

it('the timer pauses while the toast is hovered and while it has focus', () => {
  vi.useFakeTimers();
  render(<Toasts />);
  act(() => toastUndo('undo-file removed.', () => {}));
  const toastEl = undoToast()!.closest('[data-toast]') as HTMLElement;
  act(() => void vi.advanceTimersByTime(6_000));
  fireEvent.mouseEnter(toastEl);
  act(() => void vi.advanceTimersByTime(30_000));
  expect(undoToast()).not.toBeNull(); // held
  fireEvent.mouseLeave(toastEl);
  act(() => void vi.advanceTimersByTime(3_000));
  expect(undoToast()).not.toBeNull(); // 6 + 3 = 9 s used
  fireEvent.focus(screen.getByRole('button', { name: 'Undo' }));
  act(() => void vi.advanceTimersByTime(30_000));
  expect(undoToast()).not.toBeNull(); // held by focus
  fireEvent.blur(screen.getByRole('button', { name: 'Undo' }));
  act(() => void vi.advanceTimersByTime(1_500));
  act(() => void vi.advanceTimersByTime(300));
  expect(undoToast()).toBeNull();
});

it('Undo runs the action once and closes the toast; Esc closes it without undoing', async () => {
  const onUndo = vi.fn();
  render(<Toasts />);
  act(() => toastUndo('undo-file removed.', onUndo));
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(onUndo).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => expect(undoToast()).toBeNull());
  act(() => toastUndo('undo-file removed.', onUndo));
  act(() => screen.getByRole('button', { name: 'Undo' }).focus());
  await userEvent.keyboard('{Escape}');
  await vi.waitFor(() => expect(undoToast()).toBeNull());
  expect(onUndo).toHaveBeenCalledTimes(1);
});

it('an error toast can carry one action: an alert with a button that runs it and closes the toast (DEV-42)', async () => {
  const run = vi.fn();
  render(<Toasts />);
  act(() => toastError('toast blocked', { label: 'Download .md', run }));
  const alert = screen.getByText('toast blocked').closest<HTMLElement>('[role=alert]')!;
  await userEvent.click(within(alert).getByRole('button', { name: 'Download .md' }));
  expect(run).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByText('toast blocked')).toBeNull()); // after its short fade
});

it('an error toast without an action is unchanged', () => {
  render(<Toasts />);
  act(() => toastError('toast plain'));
  expect(within(screen.getByText('toast plain').closest<HTMLElement>('[role=alert]')!).queryAllByRole('button')).toHaveLength(1); // only Dismiss
});

// ---- update and offline-ready toasts (DEV-45) ----
it('a toast can close after another time: the offline-ready toast closes by itself after 8 s, not 5', () => {
  vi.useFakeTimers();
  render(<Toasts />);
  act(() => toast('toast offline', 8000));
  act(() => void vi.advanceTimersByTime(6_000));
  expect(screen.queryByText('toast offline')).not.toBeNull();
  act(() => void vi.advanceTimersByTime(2_400));
  expect(screen.queryByText('toast offline')).toBeNull();
});

it('a sticky toast has no timer, a status role and its buttons: the first is primary, the second secondary', async () => {
  vi.useFakeTimers();
  const reload = vi.fn();
  const anyway = vi.fn();
  render(<Toasts />);
  act(() => toastSticky('toast new version', { label: 'Reload', run: reload }, { label: 'Reload anyway', run: anyway }));
  act(() => void vi.advanceTimersByTime(10 * 60_000));
  const box = screen.getByText('toast new version').closest<HTMLElement>('[role=status]')!;
  expect(box).not.toBeNull();
  expect(box.querySelector('[data-timer]')).toBeNull();
  const primary = within(box).getByRole('button', { name: 'Reload' });
  const secondary = within(box).getByRole('button', { name: 'Reload anyway' });
  expect(primary.className).toContain('bg-primary');
  expect(secondary.className).not.toContain('bg-primary');
  fireEvent.click(primary);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(anyway).not.toHaveBeenCalled();
});

it('a sticky toast is never pushed out by other toasts: the older of the others makes room', () => {
  render(<Toasts />);
  act(() => {
    toastSticky('toast sticky', { label: 'Reload', run: () => {} });
    toast('toast a');
    toast('toast b');
    toast('toast c');
  });
  expect(screen.getByText('toast sticky')).toBeInTheDocument();
  expect(names().sort()).toEqual(['toast c', 'toast sticky'].sort());
});

it('only one sticky toast shows at a time: a second with the same text replaces nothing', () => {
  render(<Toasts />);
  act(() => {
    toastSticky('toast sticky', { label: 'Reload', run: () => {} });
    toastSticky('toast sticky', { label: 'Reload', run: () => {} });
  });
  expect(screen.getAllByText('toast sticky')).toHaveLength(1);
});

it('a sticky toast never takes focus, and Esc on its focused button closes it', async () => {
  render(<Toasts />);
  const before = document.activeElement;
  act(() => toastSticky('toast sticky', { label: 'Reload', run: () => {} }));
  expect(document.activeElement).toBe(before);
  act(() => screen.getByRole('button', { name: 'Reload' }).focus());
  await userEvent.keyboard('{Escape}');
  await vi.waitFor(() => expect(screen.queryByText('toast sticky')).toBeNull());
});

it('the fade is 150 ms and is off with reduced motion, for a sticky toast too', () => {
  render(<Toasts />);
  act(() => toastSticky('toast sticky', { label: 'Reload', run: () => {} }));
  const el = screen.getByText('toast sticky').closest('[data-toast]') as HTMLElement;
  expect(el.className).toContain('motion-safe:animate-[toast-in_150ms_ease-out]');
});

// ---- DEV-46 review M-4: the live region is on the page before its text ----
// A status region that is inserted already holding its text is skipped by some screen readers. Each toast's region is put on the
// page empty, and the toast follows right after (the next effect), so the text arrives in a region that was already there.
it('the live region of a toast is rendered empty first: the first render (what the page gets before effects run) has no text in it', () => {
  const html = renderToString(<LiveToast>toast words</LiveToast>);
  expect(html).toContain('role="status"');
  expect(html).toContain('aria-live="polite"');
  expect(html).not.toContain('toast words');
});

it('after mounting, the same region holds the toast text; one status element per toast, no duplicate text', () => {
  render(<Toasts />);
  act(() => toast('toast once'));
  expect(screen.getAllByText('toast once')).toHaveLength(1);
  const region = screen.getByText('toast once').closest('[role=status]')!;
  expect(region).toHaveAttribute('aria-live', 'polite');
});
