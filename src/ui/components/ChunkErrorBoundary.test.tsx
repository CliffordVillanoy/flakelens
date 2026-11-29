import { lazy, Suspense } from 'react';
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { reload } from '../lib/reload';
import { ChunkErrorBoundary } from './ChunkErrorBoundary';

afterEach(() => vi.restoreAllMocks());

// DEV-46 review I-1: a screen that cannot load (its file was removed by a newer deploy) must not leave a blank page.
const Broken = lazy(() => Promise.reject(new Error('Failed to fetch dynamically imported module')));

it('a lazy screen that fails to load shows the new-version message and a Reload button instead of a blank page', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const spy = vi.spyOn(reload, 'now').mockImplementation(() => {});
  render(
    <ChunkErrorBoundary>
      <Suspense fallback={null}>
        <Broken />
      </Suspense>
    </ChunkErrorBoundary>,
  );
  expect(await screen.findByText('A new version of FlakeLens is ready. Reload to use it.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(spy).toHaveBeenCalledTimes(1);
});

it('children that load are shown as they are', () => {
  render(
    <ChunkErrorBoundary>
      <p>fine</p>
    </ChunkErrorBoundary>,
  );
  expect(screen.getByText('fine')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
});
