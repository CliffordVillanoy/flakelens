import { mkdirSync, writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { importSampleFilesAsOwn, openApp, type Theme } from './helpers';

// Axe on every screen and state, in both themes. Serious and critical violations fail the test; every finding
// (including moderate and minor) is written to e2e/screenshots/axe/<theme>-<screen>.json for the report.
const OUT = 'e2e/screenshots';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page: Page, theme: Theme, screen: string) {
  mkdirSync(`${OUT}/axe`, { recursive: true });
  await page.screenshot({ path: `${OUT}/${theme}-${screen}.png`, fullPage: true });
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const violations = result.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.length,
    // Contrast checks carry the colours and the ratio; keep them so token problems can be reported exactly.
    details: v.nodes.slice(0, 6).map((n) => ({
      target: n.target.join(' '),
      html: n.html.slice(0, 120),
      data: n.any.map((c) => c.data).filter(Boolean),
    })),
  }));
  writeFileSync(`${OUT}/axe/${theme}-${screen}.json`, JSON.stringify({ theme, screen, violations }, null, 2));
  const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(blocking, `${theme} ${screen}: ${JSON.stringify(blocking.map((v) => [v.id, v.nodes, v.details[0]?.data]))}`).toEqual([]);
}

for (const theme of ['dark', 'light'] as const) {
  test.describe(`axe, ${theme} theme`, () => {
    test('Start and an inline import failure', async ({ page }) => {
      await openApp(page, theme);
      await scan(page, theme, '01-start');
      await page.locator('input[type=file]').setInputFiles('fixtures/playwright/wrong-format.json');
      await expect(page.getByRole('alert')).toBeVisible();
      await scan(page, theme, '02-start-failed-file');
    });

    test('Tests, controls, panel, edge states and the sample banner', async ({ page }) => {
      await openApp(page, theme);
      await page.getByRole('button', { name: 'Try sample data' }).click();
      await expect(page.locator('.ranked-row').first()).toBeVisible();
      await scan(page, theme, '03-tests-sample');

      await page.evaluate(() => (window.location.hash = '#/data')); // memory only: a hash change keeps the sample
      await expect(page.getByRole('textbox', { name: 'Commit or label' }).first()).toHaveAttribute('readonly', '');
      await scan(page, theme, '19-commit-label-readonly');
      await page.evaluate(() => (window.location.hash = '#/tests'));
      await expect(page.locator('.ranked-row').first()).toBeVisible();

      await page.getByRole('button', { name: 'Columns' }).click();
      await scan(page, theme, '04-tests-columns-open');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Export' }).click();
      await scan(page, theme, '05-tests-export-open');
      await page.keyboard.press('Escape');

      await page.locator('.ranked-row a[data-test-id]').first().click();
      await expect(page.locator('aside h2')).toBeFocused();
      await scan(page, theme, '06-test-panel');
      await page.keyboard.press('Escape');

      await page.goto('./#/tests/not-a-test'); // sample data is memory only: a hash change keeps it, a goto does not
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });

    test('Loaded data, dialogs and edge states with the user data', async ({ page }) => {
      await openApp(page, theme);
      await importSampleFilesAsOwn(page);
      await scan(page, theme, '07-tests-own-data');

      // A saved import that cannot be read: the skipped banner (with its action) and the Loaded data link.
      await page.evaluate(
        () =>
          new Promise<void>((resolve, reject) => {
            const open = indexedDB.open('flakelens');
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const tx = open.result.transaction('imports', 'readwrite');
              tx.objectStore('imports').add({ importId: 'corrupt', seq: 999, result: 'nope' });
              tx.oncomplete = () => (open.result.close(), resolve());
            };
          }),
      );
      await page.reload();
      await expect(page.getByText(/saved import couldn't be read/)).toBeVisible();
      await scan(page, theme, '16-skipped-banner');

      await page.evaluate(() => (window.location.hash = '#/tests?q=zzzz'));
      await expect(page.getByRole('heading', { name: 'No test matches "zzzz"' })).toBeVisible();
      await scan(page, theme, '08-edge-no-search-match');

      await page.evaluate(() => (window.location.hash = '#/tests?status=insufficient'));
      await expect(page.getByRole('heading', { name: /^No Not enough data tests/ })).toBeVisible();
      await scan(page, theme, '09-edge-empty-filter');

      await page.evaluate(() => (window.location.hash = '#/tests/not-a-test'));
      await expect(page.getByRole('heading', { name: "This test isn't in the loaded data" })).toBeVisible();
      await scan(page, theme, '10-edge-missing-test');

      await page.evaluate(() => (window.location.hash = '#/data'));
      await expect(page.getByRole('heading', { level: 1, name: 'Loaded data' })).toBeVisible();
      await scan(page, theme, '11-loaded-data');

      // Commit or label field: editing (counter, Save label, Cancel), then saved (status line, Remove label).
      const field = page.getByRole('textbox', { name: 'Commit or label' }).first();
      await field.fill('release-2026-11-25');
      await expect(page.getByRole('button', { name: 'Save label' }).first()).toBeVisible();
      await scan(page, theme, '17-commit-label-editing');
      await field.press('Enter');
      await expect(page.getByText('Label saved. Rankings updated.')).toBeVisible();
      await scan(page, theme, '18-commit-label-saved');

      await page.getByRole('main').getByRole('button', { name: 'Clear all data' }).click();
      await expect(page.getByRole('dialog', { name: 'Clear all data?' })).toBeVisible();
      await scan(page, theme, '12-dialog-clear-data');
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Keyboard shortcuts and help' }).click();
      await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
      await scan(page, theme, '13-dialog-shortcuts');
      await page.keyboard.press('Escape');
    });

    test('Export menu and the report: scope, empty view, preview, Markdown, sample line, no data', async ({ page }) => {
      await openApp(page, theme);
      await page.evaluate(() => (window.location.hash = '#/report'));
      await expect(page.getByText('No results to report yet')).toBeVisible();
      await scan(page, theme, '29-report-no-data');

      await page.goto('./');
      await page.getByRole('button', { name: 'Try sample data' }).click();
      await expect(page.locator('.ranked-row').first()).toBeVisible();
      await page.getByRole('button', { name: 'Export' }).click();
      await scan(page, theme, '30-export-menu');
      await page.keyboard.press('Escape');

      await page.evaluate(() => (window.location.hash = '#/tests?q=zzzz'));
      await page.getByRole('button', { name: 'Export' }).click();
      await expect(page.getByText('Nothing to export in this view')).toBeVisible();
      await scan(page, theme, '31-export-menu-empty-view');
      await page.keyboard.press('Escape');

      await page.evaluate(() => (window.location.hash = '#/report?scope=all'));
      await expect(page.getByRole('article', { name: 'FlakeLens report' })).toBeVisible();
      await scan(page, theme, '32-report-preview');
      await page.getByRole('button', { name: 'Markdown', exact: true }).click();
      await expect(page.getByTestId('report-markdown')).toBeVisible();
      await scan(page, theme, '33-report-markdown');
    });

    test('Full test page: log, evidence, correlations and its edge states', async ({ page }) => {
      await openApp(page, theme);
      await page.getByRole('button', { name: 'Try sample data' }).click();
      await expect(page.locator('.ranked-row').first()).toBeVisible();
      await page.evaluate(() => (window.location.hash = '#/tests?status=flaky'));
      await page.locator('.ranked-row a[data-test-id]').first().click();
      await page.getByRole('complementary').getByRole('link', { name: 'Open full view' }).click();
      await expect(page.getByRole('region', { name: /^Log for / })).toBeVisible();
      await scan(page, theme, '26-full-test');

      await page.getByRole('searchbox', { name: 'Search the log' }).fill('timeout');
      await expect(page.getByRole('status').filter({ hasText: /\d+ of \d+|No matches/ })).toBeVisible();
      await scan(page, theme, '27-full-test-search');

      await page.evaluate(() => (window.location.hash = '#/tests?q=shows heading'));
      await page.locator('.ranked-row a[data-test-id]').first().click();
      await page.getByRole('complementary').getByRole('link', { name: 'Open full view' }).click();
      await expect(page.getByText('No failures in the loaded runs')).toBeVisible();
      await scan(page, theme, '28-full-test-no-failures');
    });

    test('Groups, its edge states and the cause tip in the panel', async ({ page }) => {
      await openApp(page, theme);
      await page.getByRole('button', { name: 'Try sample data' }).click();
      await expect(page.locator('.ranked-row').first()).toBeVisible();
      await page.getByRole('navigation', { name: 'Views' }).getByRole('link', { name: /^Groups/ }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Failure groups' })).toBeVisible();
      await expect(page.getByRole('listitem').first()).toBeVisible();
      await scan(page, theme, '24-groups');

      await page.getByRole('searchbox', { name: 'Search failure text' }).fill('ENOSPC');
      await page.getByRole('listitem').filter({ hasText: 'ENOSPC' }).getByRole('link', { name: 'flaky: low memory' }).click();
      await expect(page.getByRole('complementary').getByText('Likely cause: Environment or resources')).toBeVisible();
      await scan(page, theme, '25-panel-cause-tip');

      await page.goto('./#/groups?q=zzz-nothing'); // a hash change keeps the sample (memory only)
      await expect(page.getByText('No groups match "zzz-nothing"')).toBeVisible();
      await scan(page, theme, '26-groups-no-match');
    });

    test('Settings, the remove dialog and the undo toast', async ({ page }) => {
      await openApp(page, theme);
      await importSampleFilesAsOwn(page);
      await page.evaluate(() => (window.location.hash = '#/settings'));
      await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
      await scan(page, theme, '20-settings');
      await page.getByText('Show thresholds').click();
      await scan(page, theme, '21-settings-thresholds-open');

      await page.evaluate(() => (window.location.hash = '#/data'));
      await expect(page.getByRole('heading', { level: 1, name: 'Loaded data' })).toBeVisible();
      await page.getByRole('button', { name: 'Remove' }).first().click();
      await expect(page.getByRole('dialog', { name: /^Remove / })).toBeVisible();
      await scan(page, theme, '22-dialog-remove-file');
      await page.getByRole('button', { name: 'Remove file' }).click();
      await expect(page.getByText(/ removed[.] Rankings updated[.]/)).toBeVisible();
      await scan(page, theme, '23-toast-undo');
    });

    // DEV-46: the install row in its three states (the browser offers installation, installed, Safari on iPhone) and the
    // offline-ready toast that the first visit shows. The update toast is scanned in e2e/pwa.spec.ts, where a second build exists.
    test('Settings install row and the offline-ready toast', async ({ page }) => {
      await openApp(page, theme);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); // the worker installed on this first visit: no toast yet
      await page.reload(); // the next load is controlled by the worker: the toast shows
      const offline = page.getByText('FlakeLens now works offline.');
      await expect(offline).toBeVisible({ timeout: 15_000 });
      await scan(page, theme, '35-toast-offline-ready');
      await page.evaluate(() => (window.location.hash = '#/settings'));
      await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
      await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => {} })));
      await expect(page.getByRole('button', { name: 'Install app' })).toBeVisible();
      await scan(page, theme, '36-settings-install');
      await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
      await expect(page.getByText('FlakeLens is installed')).toBeVisible();
      await scan(page, theme, '37-settings-installed');
    });

    // DEV-46 (UI/UX): focus on a search box is a 2px ring that passes 3:1 against the page it sits on, not only a border colour.
    test('search boxes show a focus ring', async ({ page }) => {
      await openApp(page, theme);
      await importSampleFilesAsOwn(page);
      for (const hash of ['#/tests', '#/groups']) {
        await page.evaluate((h) => (window.location.hash = h), hash);
        const box = page.locator('input[type=search]').first();
        await expect(box).toBeVisible();
        await box.focus();
        const m = await box.evaluate((input) => {
          const label = input.closest('label')!;
          const cs = getComputedStyle(label);
          const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
          const lum = ([r, g, b]: number[]) => {
            const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
            return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
          };
          let bg = label.parentElement;
          while (bg && (rgb(getComputedStyle(bg).backgroundColor)[3] ?? 1) === 0) bg = bg.parentElement;
          const back = rgb(getComputedStyle(bg ?? document.body).backgroundColor);
          const ring = rgb(cs.outlineColor);
          const [a, b] = [lum(ring), lum(back)].sort((x, y) => y - x);
          return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), ratio: (a! + 0.05) / (b! + 0.05) };
        });
        expect(m.style, hash).toBe('solid');
        expect(m.width, hash).toBe(2);
        expect(m.ratio, `${theme} ${hash}`).toBeGreaterThanOrEqual(3);
        await scan(page, theme, hash === '#/tests' ? '38-tests-search-focus' : '39-groups-search-focus');
      }
    });

    test('Leave-sample dialog and storage warning', async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'indexedDB', {
          get() {
            throw new DOMException('blocked', 'SecurityError');
          },
        });
      });
      await openApp(page, theme);
      await page.getByRole('button', { name: 'Try sample data' }).click();
      await expect(page.locator('.ranked-row').first()).toBeVisible();
      await page.locator('input[type=file]').setInputFiles('fixtures/playwright/valid-basic.json');
      await expect(page.getByRole('dialog', { name: 'Leave sample data?' })).toBeVisible();
      await scan(page, theme, '14-dialog-leave-sample');
      await page.getByRole('button', { name: 'Analyse my files' }).click();
      await expect(page.getByText("This browser won't keep your data")).toBeVisible();
      await scan(page, theme, '15-storage-off-warning');
    });
  });
}
