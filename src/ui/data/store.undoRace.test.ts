import 'fake-indexeddb/auto';
import { it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { clearAll as clearDb, loadDataset } from './db';
import { parseFiles } from './worker';
import { useStore } from './store';

// DEV-46 security re-check of I-3: the Undo token must carry the clear-all count from the moment of removal, not from when the
// slow storage delete finished. A Clear all data that runs during that delete must make the Undo useless.
const gate = vi.hoisted(() => ({ release: null as null | (() => void), slow: false }));
vi.mock('./db', async (original) => {
  const real = await original<typeof import('./db')>();
  return {
    ...real,
    deleteImport: async (id: string) => {
      if (gate.slow) await new Promise<void>((r) => (gate.release = r));
      return real.deleteImport(id);
    },
  };
});
vi.mock('./parser', () => ({
  workerParser: () => ({ parseFiles: async (...a: Parameters<typeof parseFiles>) => parseFiles(...a), terminate: () => {} }),
}));

const lab = (f: string) => new File([readFileSync(`fixtures/lab/${f}`, 'utf8')], f);
const initial = useStore.getState();

beforeEach(async () => {
  gate.slow = false;
  gate.release = null;
  await clearDb();
  useStore.setState(initial, true);
  await useStore.getState().restore();
  await useStore.getState().importFiles([lab('run-00.json'), lab('run-01.json')]);
});

it('Clear all data while the storage delete of a removal is still running: the Undo is refused and nothing comes back', async () => {
  gate.slow = true;
  const removing = useStore.getState().removeImport(useStore.getState().dataset.imports[0]!.importId);
  await vi.waitFor(() => expect(gate.release).not.toBeNull()); // the delete is waiting
  gate.slow = false;
  await useStore.getState().clearAll(); // Clear all data runs in the middle of it
  gate.release!();
  const gone = (await removing)!;
  expect(await useStore.getState().restoreRemoved(gone)).toBe(false);
  expect(useStore.getState().dataset.imports).toEqual([]);
  expect((await loadDataset()).imports).toEqual([]);
});

it('a restore whose storage save is still running when Clear all data happens does not leave the row behind', async () => {
  const gone = (await useStore.getState().removeImport(useStore.getState().dataset.imports[0]!.importId))!;
  const restoring = useStore.getState().restoreRemoved(gone);
  await useStore.getState().clearAll(); // runs while the save is in flight
  await restoring;
  expect(useStore.getState().dataset.imports).toEqual([]);
  expect((await loadDataset()).imports).toEqual([]); // the saved row was removed again
});
