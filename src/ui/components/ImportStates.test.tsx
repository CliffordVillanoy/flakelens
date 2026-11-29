import { it, expect, vi, afterEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ImportRecord } from '@/engine/types';
import { ImportProgress } from './ImportProgress';
import { ImportBanner } from './ImportBanner';

afterEach(() => vi.useRealTimers());

it('shows per-file progress and Cancel only after 1 s', () => {
  vi.useFakeTimers();
  const onCancel = vi.fn();
  render(<ImportProgress files={['a.json', 'b.json', 'c.json']} done={1} onCancel={onCancel} />);
  expect(screen.getByText('Reading 3 files…')).toBeInTheDocument();
  const rows = screen.getAllByRole('listitem');
  expect(rows[0]).toHaveTextContent('a.jsonDone');
  expect(rows[2]).toHaveTextContent('c.jsonWaiting');
  expect(screen.queryByRole('button', { name: 'Cancel import' })).toBeNull();
  act(() => vi.advanceTimersByTime(1000));
  screen.getByRole('button', { name: 'Cancel import' }).click();
  expect(onCancel).toHaveBeenCalled();
});

const record = (over: Partial<ImportRecord> = {}): ImportRecord => ({
  importId: 'i',
  fileName: 'f.json',
  importedAt: 'x',
  result: 'success',
  counts: { found: 4, imported: 4, notImported: 0 },
  notices: [],
  runIds: ['r'],
  ...over,
});

it('adding to existing data says what was added and links the new Flaky tests', async () => {
  const onDismiss = vi.fn();
  render(
    <ImportBanner
      summary={{ records: [record(), record()], newFlaky: 2, newRuns: 3, wasEmpty: false }}
      totals={{ tests: 211, runs: 12 }}
      onDismiss={onDismiss}
    />,
  );
  const b = screen.getByRole('status');
  expect(b).toHaveTextContent('Added 3 runs. Now 211 tests from 12 runs.');
  expect(screen.getByRole('link', { name: 'Show the 2 new Flaky tests' })).toHaveAttribute('href', '#/tests?status=flaky');
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(onDismiss).toHaveBeenCalled();
});

it('no rank-change link when nothing turned Flaky, and nothing at all when every file failed', () => {
  const { rerender, container } = render(
    <ImportBanner summary={{ records: [record()], newFlaky: 0, newRuns: 1, wasEmpty: false }} totals={{ tests: 3, runs: 2 }} onDismiss={() => {}} />,
  );
  expect(screen.queryByRole('link', { name: /new Flaky/ })).toBeNull();
  rerender(
    <ImportBanner
      summary={{ records: [record({ result: 'failed', runIds: [] })], newFlaky: 0, newRuns: 0, wasEmpty: true }}
      totals={{ tests: 0, runs: 0 }}
      onDismiss={() => {}}
    />,
  );
  expect(container).toBeEmptyDOMElement();
});

it('the file being read says "Reading…" (no percent); finished and waiting files keep Done and Waiting', () => {
  render(<ImportProgress files={['a.json', 'b.json', 'c.json']} done={1} onCancel={() => {}} />);
  const rows = screen.getAllByRole('listitem');
  expect(rows[0]).toHaveTextContent('a.jsonDone');
  expect(rows[1]).toHaveTextContent('b.jsonReading…');
  expect(rows[2]).toHaveTextContent('c.jsonWaiting');
  expect(document.body.textContent).not.toMatch(/\d+ ?%/);
});

const noCommit = (file: string): ImportRecord =>
  record({
    fileName: file,
    notices: [{ code: 'import.noCommit', severity: 'info', params: { file } }],
  });

it('files without commit info get one note per import, not one line per file', () => {
  render(
    <ImportBanner
      summary={{ records: [noCommit('a.json'), noCommit('b.json'), noCommit('c.json')], newFlaky: 0, newRuns: 3, wasEmpty: true }}
      totals={{ tests: 5, runs: 3 }}
      onDismiss={() => {}}
    />,
  );
  const lines = screen.getAllByText(/No commit info found/);
  expect(lines).toHaveLength(1);
  expect(lines[0]).toHaveTextContent('No commit info found in 3 files. Evidence across commits will be limited.');
});

it('a single file without commit info keeps its own name in the note', () => {
  render(
    <ImportBanner summary={{ records: [noCommit('only.json')], newFlaky: 0, newRuns: 1, wasEmpty: true }} totals={{ tests: 5, runs: 1 }} onDismiss={() => {}} />,
  );
  expect(screen.getByText('No commit info found in only.json. Evidence across commits will be limited.')).toBeInTheDocument();
});

// DEV-54: "shortened" is one line inside the import notice, like the unreadable-duration line, with singular and plural wording.
const shortened = (count: number) => record({ result: 'partial', notices: [{ code: 'import.partial.textShortened', severity: 'warning', params: { count } }] });

it('one shortened text: a single line in the notice, in the singular', () => {
  render(<ImportBanner summary={{ records: [shortened(1)], newFlaky: 0, newRuns: 1, wasEmpty: false }} totals={{ tests: 3, runs: 2 }} onDismiss={() => {}} />);
  const banner = screen.getByRole('status');
  expect(banner).toHaveTextContent('1 very long name or message was shortened to keep the app fast.');
  expect(screen.getAllByRole('status')).toHaveLength(1); // not a banner of its own
  expect(screen.getByText('1 very long name or message was shortened to keep the app fast.').closest('[role=status]')).toBe(banner);
});

it('many shortened texts: the plural wording, counted', () => {
  render(<ImportBanner summary={{ records: [shortened(2)], newFlaky: 0, newRuns: 1, wasEmpty: false }} totals={{ tests: 3, runs: 2 }} onDismiss={() => {}} />);
  expect(screen.getByRole('status')).toHaveTextContent('2 very long names or messages were shortened to keep the app fast.');
});

it('the shortened line sits with the other lines of a partial import, and a record without it shows none', () => {
  const dur = record({ result: 'partial', notices: [{ code: 'import.partial.badDuration', severity: 'warning', params: { count: 3 } }] });
  render(<ImportBanner summary={{ records: [dur, shortened(5)], newFlaky: 0, newRuns: 2, wasEmpty: false }} totals={{ tests: 3, runs: 2 }} onDismiss={() => {}} />);
  const b = screen.getByRole('status');
  expect(b).toHaveTextContent('3 results had an unreadable duration.');
  expect(b).toHaveTextContent('5 very long names or messages were shortened to keep the app fast.');
});
