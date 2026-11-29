// Every user-facing string. Keys and copy follow docs/ux/04-ux-copy.md (section 4, with the
// renames in sections 6 to 8). Keys the doc writes as "a / b" or "[optional]" are split into one key each.
export const catalog = {
  // Global header
  'app.name': 'FlakeLens',
  'header.sampleTag': 'Sample data',
  'header.addFiles.sample': 'Add your files',
  'header.addFiles': 'Add files',
  'header.clearAll': 'Clear all data',
  'header.theme.toLight': 'Switch to light theme',
  'header.theme.toDark': 'Switch to dark theme',
  'header.help': 'Keyboard shortcuts and help',

  // Status display names (glossary; engine labels stay internal)
  'status.flaky': 'Flaky',
  'status.suspect': 'Unproven',
  'status.failing': 'Failing',
  'status.stable': 'Stable',
  'status.insufficient': 'Not enough data',
  'status.new': 'New',

  // Test health summary (replaces the header data chip)
  'health.title': 'Test health',
  'health.subtitle': '{tests} tests · {runs} runs',
  'health.notImported': '{n} results not imported',

  // Start (no data)
  'start.title': 'Find your flaky tests',
  'start.lead': 'A flaky test passes and fails on the same code. Drop your test reports to rank them.',
  'start.drop.title': 'Drop report files here',
  'start.drop.hint': 'More runs give better results.',
  'start.browse': 'Browse files',
  'start.sample': 'Try sample data',
  // Interim (DEV-31), to be confirmed by the UI/UX chat: the sample files could not be fetched or read.
  'sample.fail': "The sample data couldn't be loaded.",
  'sample.retry': 'Try again',
  'start.privacy': 'Your files stay in this browser. Nothing is uploaded.',
  'start.help.title': 'How do I get a report file?',
  'start.help.step1': 'In CI, run your tests with the JSON reporter and save the file as an artifact:',
  'start.help.command': 'npx playwright test --reporter=json > results.json',
  'start.help.step2': 'Then download that file from your last 5 to 10 CI runs and drop them all here at once.',
  // Backticks mark inline code; rendered by <WithCode>.
  // Interim (DEV-43), to be confirmed by the UI/UX chat.
  'start.help.junit': 'Using JUnit XML? Drop the XML files the same way. Maven writes them to target/surefire-reports.',
  'start.help.oneRun': 'Only one run? Turn on retries, or add `--repeat-each=5` once, so a single run already shows flakiness.',

  // Import progress and results (spec 9.1)
  'import.reading': 'Reading {count, plural, one {# file} other {# files}}…',
  'import.file.done': 'Done',
  'import.file.waiting': 'Waiting',
  'import.cancel': 'Cancel import',
  'import.success': 'Imported {tests, plural, one {# test} other {# tests}} from {runs, plural, one {# run} other {# runs}}.',
  'import.added': 'Added {newRuns, plural, one {# run} other {# runs}}. Now {tests, plural, one {# test} other {# tests}} from {runs, plural, one {# run} other {# runs}}.',
  'import.rankChange': '{count, plural, one {# new Flaky test} other {# new Flaky tests}} since your last import.',
  'import.rankChange.link': 'Show the {count} new Flaky tests',
  'import.partial':
    'Imported {tests, plural, one {# test} other {# tests}} from {runs, plural, one {# run} other {# runs}}. {count, plural, one {# result was} other {# results were}} not imported.',
  'import.partial.noStatus': '{count, plural, one {# result had} other {# results had}} no status: "{test}" (run {run})',
  'import.partial.noName': '{count, plural, one {# test had} other {# tests had}} no name (run {run}, position {pos})',
  'import.partial.badDuration': '{count} results had an unreadable duration. They were kept without it.',
  'import.partial.textShortened': '{count, plural, one {# very long name or message was} other {# very long names or messages were}} shortened to keep the app fast.', // confirmed by UI/UX (DEV-54)
  'import.partial.badDate': "{file}: the run start time couldn't be read, so this run keeps its import order.",
  'import.dupeIds': '{count} tests shared a name. They were told apart by project name and position.',
  'import.dupeRun': "This run was already loaded, so it wasn't counted twice.",
  'import.noCommit.many': 'No commit info found in {count} files. Evidence across commits will be limited.',
  'import.progress.reading': 'Reading…',
  'import.noCommit': 'No commit info found in {file}. Evidence across commits will be limited.',
  'import.fail.format':
    "{file} wasn't imported. It isn't a Playwright JSON or JUnit XML report.",
  // Interim (DEV-43), to be confirmed by the UI/UX chat: an XML file with a document type that defines entities.
  'import.fail.unsafe': "{file} wasn't imported. It defines XML entities, which FlakeLens never reads.",
  'import.fail.unreadable': "{file} couldn't be read. It may be cut off. Try downloading it again.",
  'import.fail.tooBad': "{file} wasn't imported. Too much of it was unclear to rank tests reliably.",
  'import.fail.tooLarge': '{file} is larger than the {limit} limit. Try a file with fewer runs.',
  // Interim copy from the planning chat (DEV-13), pending UI/UX confirmation.
  'import.fail.timeout': "{file} took too long to read and wasn't imported. Try a smaller file or fewer runs.",
  // Interim keys (DEV-21), to be confirmed by the UI/UX chat.
  'import.fail.tooMany': "That's more than {limit} files at once. Drop fewer files, or split them into batches.",
  'import.fail.tooBig': 'These files add up to more than {limit}. Drop fewer files at a time.',
  'import.fail.crash': "FlakeLens couldn't finish reading your files, and nothing was changed. Try again, or try fewer files.",
  'import.others': '{count, plural, one {# other file} other {# other files}} imported. You can drop another file here.',
  'import.viewNotices': 'View all notices',
  'import.region': 'Import reports',
  'import.result': 'Import result',
  'banner.dismiss': 'Dismiss',
  'import.downloadList': 'Download not-imported list',
  'import.formatHelp': 'Which format do I need?',

  // Leave sample dialog
  'leaveSample.title': 'Leave sample data?',
  'leaveSample.body': 'Your {count, plural, one {file is} other {# files are}} analysed on {count, plural, one {its} other {their}} own.',
  'leaveSample.stay': 'Stay in sample',
  'leaveSample.confirm': 'Analyse my files',

  // Tests (ranked list)
  'tests.h1': 'Tests ranked by fix priority',
  // Simplification pass (docs/ux/12-simplification-pass.md): one sentence; the not-imported link is in the health box.
  'tests.banner.sample': 'Sample data. Start with the top 3 Flaky tests.',
  'tests.banner.exitSample': 'Exit sample',
  'tests.filter.label': 'Filter by status',
  'tests.filter.all': 'All',
  'tests.filter.flaky': 'Flaky',
  'tests.filter.suspect': 'Unproven',
  'tests.filter.failing': 'Failing',
  'tests.wasted.title': 'Wasted CI time',
  'tests.wasted.estimate': '+ ~{min} min possible',
  // Interim: the reason moved out of the line into a tooltip.
  'tests.wasted.estimate.hint': 'An estimate, from Unproven tests.',
  'tests.search.placeholder': 'Search tests and files',
  'tests.moreColumns': 'More columns',
  'tests.col.rank': '#',
  'tests.col.rank.label': 'Rank',
  'tests.col.test': 'Test',
  'tests.col.status': 'Status',
  'tests.col.runs': 'Last 12 runs',
  'tests.col.why': 'Evidence',
  'tests.col.wasted': 'Wasted time',
  'tests.col.wasted.hint':
    'CI minutes spent on failed attempts of commits where this test also passed. Sorts inside each group.',
  'tests.export': 'Export',
  'tests.export.copyTop': 'Copy top Flaky tests',
  'tests.export.copyTop.hint': 'Markdown list: rank, name, evidence, wasted minutes',
  'tests.export.csv': 'Download CSV',
  'tests.export.json': 'Download JSON',
  'tests.group.show': 'Show {count} {group} tests',
  // tests.count (04-ux-copy section 6) composed as four whole sentences, so plurals and word order stay translatable.
  'tests.count.all': 'Showing all {count, plural, one {# test} other {# tests}}, grouped by status, {sort}',
  'tests.count.status': 'Showing {count, plural, one {# {status} test} other {# {status} tests}}, grouped by status, {sort}',
  'tests.count.search':
    'Showing {count, plural, one {# test} other {# tests}} matching "{query}", grouped by status, {sort}',
  'tests.count.statusSearch':
    'Showing {count, plural, one {# {status} test} other {# {status} tests}} matching "{query}", grouped by status, {sort}',
  'sort.rank': 'most urgent first',
  'sort.wasted': 'sorted by wasted time',
  'sort.test': 'sorted by test name',
  // Table controls (board 8). Interim copy where 04-ux-copy has no key yet; flagged for the UI/UX chat.
  'tests.columns': 'Columns',
  'tests.columns.title': 'Choose columns',
  'tests.columns.locked': '(always shown)',
  'tests.columns.reset': 'Reset to default',
  'tests.columns.saved': 'Saved in this browser',
  'tests.col.score': 'Flakiness score',
  'tests.col.mixed': 'Mixed commits',
  'tests.col.flip': 'Flip rate',
  'tests.col.lastFailed': 'Last failed',
  'tests.col.project': 'Project',
  'cell.fraction': '{a} of {b}',
  'tests.density': 'Row density',
  'tests.density.compact': 'Compact',
  'tests.density.comfortable': 'Comfortable',
  'tests.filters': 'Active filters',
  'tests.filters.status': 'Status: {status}',
  'tests.filters.search': 'Search: "{query}"',
  'tests.filters.remove': 'Remove filter {filter}',
  'tests.filters.clear': 'Clear filters',
  'tests.rows': 'Rows {a} to {b} of {n}',
  'tests.health.scope': 'All {n} tests',
  'tests.health.label': 'Status of {tests, plural, one {# test} other {# tests}}: {list}',
  'run.pass': 'Passed',
  'run.retryPass': 'Passed on retry',
  'run.fail': 'Failed',
  'run.skip': 'Skipped',
  'runs.label': 'Last {count} runs, oldest first: {list}',
  'glossary.suspect': 'Mixed results, but never on the same commit. Could be flaky or a real bug',
  'glossary.mixedCommit': 'A commit where the test both passed and failed',
  'glossary.wasted': 'Minutes of failed attempts on commits where the test also passed',
  'tests.keys': 'j k move · Enter open · / search · ? all shortcuts',
  'tests.group.flaky': 'Flaky · {n} · Different results on the same commit',
  'tests.group.suspect': 'Unproven · {n} · Mixed results, never on the same commit. Could be flaky or a real bug',
  'tests.group.failing': 'Failing · {n} · Fails almost every run. Likely a real bug',
  'tests.group.stable': 'Stable · {n} · No sign of flakiness',
  'tests.group.insufficient': 'Not enough data · {n} · Too little history to judge',

  // Evidence sentences (number first)
  'why.mixed': '{m} of {g} commits had mixed results',
  'why.retry': 'Passed on retry in {r} of {n} runs',
  'why.suspect': 'Switched pass and fail {f} times in {n} runs',
  'why.failing': 'Failed {x} of {n} runs',
  'why.failingWasFlaky': 'Failed {x} of {x} runs since {sha}',
  'why.stable': 'Passed {n} of {n} runs',
  'why.insufficient': 'Only {count, plural, one {# attempt} other {# attempts}} loaded',

  // Wasted time cell
  'wasted.measured': '{min} min',
  'wasted.estimate': '~{min} min (est.)',
  'wasted.none': '—',

  // Test detail panel
  'panel.prev': 'Previous test',
  'panel.next': 'Next test',
  'panel.position': '{i} of {count} shown',
  'panel.copySummary': 'Copy summary',
  'panel.copySummary.done': 'Summary copied',
  'panel.close': 'Close panel',
  'panel.wasted': 'Wasted CI time {min} min',
  'panel.diffstat': '{passed} passed · {failed} failed attempts',
  'panel.history.title':
    'Run history · {runs, plural, one {# run} other {# runs}} on {commits, plural, one {# commit} other {# commits}}',
  'panel.history.legend.mixed': 'Mixed commit',
  'panel.failure.metaNoDate': 'Run {n} · attempt {a} of {total}',
  'panel.wasted.label': 'Wasted CI time',
  'panel.close.hint': 'Close panel (Esc)',
  'panel.history.filter.all': 'All attempts',
  'panel.history.filter.failures': 'Failures only',
  'panel.history.runLabel': 'Run {n}, commit {sha}: {attempts}',
  'panel.history.runLabel.mixed': 'Run {n}, commit {sha}, mixed commit: {attempts}',
  'panel.fileBar': '{file} · project {project}',
  'panel.history.list': 'Runs grouped by commit, oldest first',
  'panel.history.show': 'Show',
  'panel.failure.diff': 'Latest failure as a diff: failed attempt, then the retry that passed',
  'run.attempt.pass': 'pass',
  'run.attempt.fail': 'fail',
  'run.attempt.retry': 'passed on retry',
  'run.attempt.skip': 'skipped',
  // Copy summary (04-ux-copy "Copy summary"), one key per line.
  'summary.title': '{name} ({file})',
  'summary.status': 'Status: {status}. {evidence}.',
  'summary.wasted': 'Wasted CI time: {min} min across {runs, plural, one {# run} other {# runs}}.',
  'summary.failure': 'Latest failure: run {n}, commit {sha}: {message}',
  'summary.footer': 'Analysed locally with FlakeLens. Likely cause, not proof.',
  // Interim copy from the planning chat (DEV-16), pending UI/UX confirmation.
  'toast.copyFailed': "Couldn't copy. Your browser blocked clipboard access. Select the text and copy it yourself.",
  'panel.note.title': 'What this means',
  'panel.note.next': 'What to check next',
  // Interim (Test detail board): the closed block with the other checks and the quarantine tip.
  'panel.note.more': 'More to check',
  'panel.failure.title': 'Latest failure',
  'panel.failure.meta': 'Run {n} · attempt {a} of {total}',
  'panel.failure.hunk': 'Run {n} · attempt {a} failed, attempt {b} passed · same commit',
  'panel.failure.sign.fail': 'fail',
  'panel.failure.sign.pass': 'pass',
  'panel.failure.passedAfter': 'Attempt {a} passed in {s} s.',
  'panel.failure.prev': 'Show previous failure',
  'panel.failure.copy': 'Copy error message',
  'panel.score.title': 'How the score is built',
  'panel.score.score':
    'Flakiness score {s} of 100: how strongly the evidence points to flakiness. Higher means more certain.',
  'panel.score.mixed': 'Mixed commits {m} of {g}: commits where this test both passed and failed.',
  'panel.score.flip': 'Flip rate {f}: how often the result switched between pass and fail from one attempt to the next.',
  'panel.score.seen': 'First seen {first} · last failed {last}',

  // Status notes
  // One sentence (Test detail board, docs/ux/12 rule 2); pinned in copy-sync.test.ts BOARD_WINS.
  'note.flaky.means': 'This test gave different results on the same code.',
  'note.flaky.next':
    "Waits and timing · Shared data or state · Test order · Slow or unavailable services the test needs. Tip: while you investigate, quarantine it in CI so it can't block merges.",
  'note.suspect.means': 'Results are mixed but never on the same commit, so it could be flaky or a real bug.',
  'note.suspect.next': 'Code changes near the first failure · Run it again several times on one commit to confirm.',
  'note.failing.means': 'It fails almost every run, so it is likely a real bug or a broken test.',
  'note.failing.next': 'The first commit where it started failing · Recent changes to the feature or the test.',
  'note.failingWasFlaky.means': 'It fails almost every run now. It was flaky before {sha}.',
  'note.failingWasFlaky.next': 'What changed at {sha} · Whether the flaky behaviour hid a real bug.',
  'note.stable.means': 'No sign of flakiness in the loaded runs.',
  'note.stable.next': 'Nothing needed.',
  'note.stable.nextLow': 'Nothing needed. With only {n} runs loaded, confidence is low.',
  'note.insufficient.means': 'There is too little history to judge this test.',
  'note.insufficient.next': 'Load more runs, ideally several on the same commit · Or turn on retries in CI.',

  // Loaded data
  'data.back': 'Back to tests',
  'data.title': 'Loaded data',
  'data.summary': '{files, plural, one {# file} other {# files}} · {runs, plural, one {# run} other {# runs}} · last added {date}',
  'data.files': 'Files · {count}',
  'data.file.meta': '{runs, plural, one {# run} other {# runs}} · {tests, plural, one {# test} other {# tests}}',
  'data.file.ok': 'Imported',
  'data.file.partial': 'Partly imported',
  // Interim copy (DEV-17): a file that could not be imported at all still has a row.
  'data.file.failed': "Couldn't import",
  'data.notices': 'Notices · {count}',
  'data.download.csv': 'CSV',
  'data.download.json': 'JSON',
  'data.runs': 'Runs · {count}',
  'data.runs.label': 'Runs',
  'data.runs.col.run': 'Run',
  'data.runs.col.commit': 'Commit',
  'data.runs.col.branch': 'Branch',
  'data.runs.col.browser': 'Browser',
  'data.runs.col.shard': 'Shard', // interim (DEV-39)
  'data.runs.shard': '{current} of {total}', // interim (DEV-39)
  'data.runs.col.time': 'Time',
  'data.runs.col.tests': 'Tests',
  'data.runs.showAll': 'Show all {count} runs',
  'data.remove.action': 'Clear all data',

  // Commit or label per file (DEV-32; copy doc section 11, trimmed by the second sweep, section 7b of the simplification pass)
  'files.commit.label': 'Commit or label',
  'files.commit.source.report': 'From the report',
  'files.commit.source.none': 'No commit info',
  'files.commit.source.user': 'Your label',
  'files.commit.source.readonly': 'Read-only',
  'files.commit.hint.none': 'No commit info found. This file counts as its own commit.',
  'files.commit.hint.shared': 'Also used by {count, plural, one {# other file} other {# other files}}.',
  'files.commit.counter': '{n} / 100',
  'files.commit.tooLong': 'Labels can be up to 100 characters. Typing stops at the limit.',
  'files.commit.save': 'Save label',
  'files.commit.cancel': 'Cancel',
  'files.commit.remove': 'Remove label',
  'files.commit.saved': 'Label saved. Rankings updated.',
  'files.commit.removed': 'Label removed. Rankings updated.',
  'files.commit.saveFailed': "Couldn't save the label. Your browser blocked storage, so the label would be lost when you close the tab.",
  'files.commit.readonly': 'Read-only in sample data.',
  // Interim copy (DEV-32, UI/UX to confirm): the board shows these but the copy doc has no key for them.
  'files.commit.empty': 'Add a commit or label',
  'files.commit.retry': 'Try again',
  'files.commit.keys': 'Enter saves. Esc cancels.',
  // Settings (DEV-33, copy doc section 12). Hints under labels are retired (rule 8); the shortcut keys are a tooltip.
  'settings.title': 'Settings',
  'settings.back': 'Back to tests',
  'settings.appearance': 'Appearance',
  'settings.theme': 'Theme',
  'settings.shortcuts': 'Single-key shortcuts',
  'settings.rules.title': 'How rankings are decided',
  'settings.data.title': 'Your data',
  'settings.about.title': 'About',
  // Interim copy (DEV-33, UI/UX to confirm): wording the board shows but the copy doc has no key for, or shortens.
  'settings.theme.dark': 'Dark',
  'settings.theme.light': 'Light',
  'settings.shortcuts.tip': 'j, k, /, ? and Enter work when you are not typing in a field.',
  'settings.rules.note': 'These are starting values, not calibrated yet.',
  'settings.rules.show': 'Show thresholds',
  'settings.rules.failing': 'Fails {rate}% or more of its last {window} runs.',
  'settings.rules.unproven': 'Has at least {min} attempts and switches between pass and fail at least {flips} times in {window}.',
  'settings.rules.insufficient': 'Fewer than {min} attempts, unless it passed on retry.',
  'settings.rules.rejected.name': 'File rejected',
  'settings.rules.rejected': 'More than half of its records are unclear, so rankings would mislead.',
  'settings.about.version': 'FlakeLens {version}',
  'settings.about.source': 'Source code',
  'settings.about.report': 'Report an issue',
  'settings.about.security': 'Security policy',
  'settings.about.license': 'MIT licence',
  // Remove one file (DEV-33, copy doc section 12; file.remove.undoHint is retired, rule 8)
  'file.remove': 'Remove',
  'file.remove.title': 'Remove {file}?',
  'file.remove.body': 'This removes the file and everything that came only from it. Rankings are recalculated.',
  'file.remove.runs': '{count, plural, one {# run and its attempts} other {# runs and their attempts}}',
  'file.remove.tests': '{count, plural, one {# test changes status or evidence} other {# tests change status or evidence}}',
  'file.remove.label': 'the commit label "{label}"',
  'file.remove.shared':
    'This removes {removed, plural, one {1 run} other {# runs}}. {kept, plural, one {1 run in this file is} other {# runs in this file are}} also in {other}, so {kept, plural, one {it stays} other {they stay}}.',
  'file.remove.last': 'This is your last file. Removing it clears all results and takes you back to the start screen.',
  'file.remove.keep': 'Keep file',
  'file.remove.confirm': 'Remove file',
  'toast.fileRemoved': '{file} removed. Rankings updated.',
  'toast.fileRemoved.last': '{file} removed. All results cleared.',
  'toast.fileRestored': '{file} restored. Rankings updated.',
  'toast.undo': 'Undo',
  // Installable app (DEV-45; copy doc section 13). The install rows have no hints: the explanation is a tooltip (interim keys: pwa.install.tip, pwa.install.ios).
  'pwa.update': 'A new version of FlakeLens is ready. Reload to use it.',
  'pwa.updateAction': 'Reload',
  'pwa.update.storageOff': "A new version is ready. Reloading clears your results because this browser isn't saving them.",
  'pwa.updateAction.anyway': 'Reload anyway',
  'pwa.offlineReady': 'FlakeLens now works offline.',
  'pwa.install.title': 'Install FlakeLens',
  'pwa.install.tip': 'Opens in its own window and works offline. Your data stays in this browser.', // interim: the old pwa.install.hint, now a tooltip
  'pwa.install.action': 'Install app',
  'pwa.installed.title': 'FlakeLens is installed',
  'pwa.installed.badge': 'Installed',
  'pwa.install.ios': 'On iPhone or iPad: Share, then Add to Home Screen', // interim: replaces pwa.install.ios.title and .hint
  // Failure groups and cause tips (DEV-38; copy doc section 14, shortened by the simplification pass: no lead sentence,
  // no "Showing n of N", no unknown note, no first-seen or run count in the meta line, "Evidence from the logs" is screen-reader only)
  'groups.tab': 'Groups',
  'groups.title': 'Failure groups',
  'groups.search': 'Search failure text',
  'groups.sort.failures': 'Most failures',
  'groups.sort.tests': 'Most tests',
  'groups.sort.latest': 'Latest',
  'groups.meta': '{failures, plural, one {# failure} other {# failures}} · {tests, plural, one {# test} other {# tests}} · last seen {date}',
  'groups.env.title': '{count, plural, one {# test} other {# tests}} failed the same way in run {run}',
  'groups.evidence': 'Evidence from the logs',
  'groups.showTests': '{count, plural, one {Show the test} other {Show all # tests}}',
  'groups.chip': 'Likely cause: {cause}',
  'groups.chip.confidence': '{level} confidence',
  'groups.chip.unknown': 'Cause unknown',
  'groups.empty.title': 'No failures to group',
  'groups.empty.body': 'Every test passed in the loaded runs. Groups appear when a test fails.',
  'groups.noMatch.title': 'No groups match "{q}"',
  'groups.noMatch.body': 'Try a shorter word from the error message.',
  'groups.noMatch.clear': 'Clear search',
  'groups.long.note': 'Long messages are cut at 300 characters. The full text stays one click away.',
  'groups.long.show': 'Show full message',
  'panel.cause.title': 'Likely cause: {cause}',
  'panel.cause.group': 'See the group of {count, plural, one {# failure} other {# failures}}',
  'cause.timing': 'Timing and waits',
  'cause.timing.tip': 'Wait for something you can see on the page, not a fixed delay.',
  'cause.order': 'Order dependency',
  'cause.order.tip': 'Run it alone to check, and let it set up its own state.',
  'cause.sharedState': 'Shared state or data',
  'cause.sharedState.tip': 'Give each test its own data and clean up after it.',
  'cause.network': 'Network or external service',
  'cause.network.tip': 'Mock the call, or retry only that call.',
  'cause.environment': 'Environment or resources',
  'cause.environment.tip': "Check the runner's memory, disk and CPU during the failing run.",
  'cause.concurrency': 'Concurrency',
  'cause.concurrency.tip': 'Wait for the first to finish before you check.',
  'cause.locator': 'Locator or UI',
  'cause.locator.tip': 'Use a steady locator, such as a role or a test id.',
  'cause.time': 'Time and randomness',
  'cause.time.tip': 'Fix the time and seed the random values.',
  'cause.infrastructure': 'Infrastructure',
  'cause.infrastructure.tip': 'Check the runner, then run it again.',
  'cause.unknown': 'Cause unknown',
  // Interim copy (DEV-38, UI/UX to confirm): the board shows these controls but the copy doc has no key for them.
  'tests.tab': 'Tests',
  'groups.tabs.label': 'Views',
  'groups.sort.label': 'Sort groups',
  'groups.level.high': 'High',
  'groups.level.medium': 'Medium',
  'groups.level.low': 'Low',
  'groups.evidence.more': 'Show all {count} lines',
  'groups.evidence.less': 'Show fewer lines',
  'groups.hideTests': 'Show fewer tests',
  'groups.long.hide': 'Show less',
  'groups.list': 'Failure groups',
  'import.noCommit.link': 'Add a commit label',
  'runs.commit.labelTag': 'label',

  // Empty and edge states
  'empty.filter.title': 'No {status} tests in {runs, plural, one {this # run} other {these # runs}}',
  'empty.filter.body': 'More runs make this more certain.',
  'empty.filter.action': 'Show all tests',
  'empty.search.title': 'No test matches "{query}"',
  'empty.search.body': 'Search covers test names and file names.',
  'empty.search.suggest': 'Search for "{suggestion}" instead',
  'empty.search.clear': 'Clear search',
  'missing.test.title': "This test isn't in the loaded data",
  'missing.test.body': 'It may have been renamed, or its files were cleared.',
  'missing.test.action': 'Back to tests',
  'storage.fail':
    "Your saved data couldn't be read. Reload to try again. If it keeps happening, clear all data and re-import.",
  'storage.reload': 'Reload page',
  'storage.skipped.action': 'Clear all data',
  // Interim key (DEV-20), to be confirmed by the UI/UX chat.
  'storage.skipped':
    "{count, plural, one {# saved import} other {# saved imports}} couldn't be read and {count, plural, one {was} other {were}} skipped. Clear all data to remove {count, plural, one {it} other {them}}.",
  'storage.off': "This browser won't keep your data after you close the tab. Results are still shown for now.",

  // Clear all data dialog
  'clear.title': 'Clear all data?',
  'clear.body':
    "This deletes {files, plural, one {# file} other {# files}}, {runs, plural, one {# run} other {# runs}} and all results from this browser. You can't undo this. Your theme and display choices are kept.",
  'clear.keep': 'Keep my data',
  'clear.confirm': 'Clear all data',
  'clear.done': 'All local data cleared',

  // Shortcuts sheet
  'keys.title': 'Keyboard shortcuts',
  'keys.close': 'Close',
  // Interim copy (DEV-18), pending UI/UX confirmation.
  'skip.results': 'Skip to results',
  'keys.toggle': 'Single-key shortcuts',
  'keys.list': 'j / k: Next / previous test · Enter: Open details · Esc: Close details · /: Search · ?: This sheet',

  // Export menu and report (board 14, DEV-42). Keys marked (interim) have no confirmed wording yet.
  'export.scope': 'What to export',
  'export.scope.view': 'Current view ({count, plural, one {# test} other {# tests}})',
  'export.scope.all': 'All tests ({count})',
  'export.scope.view.hint': '{tab} tab, search "{q}"', // tooltip only (rule 8)
  'export.scope.view.hint.noSearch': '{tab} tab', // tooltip only (interim)
  'export.scope.all.hint': 'Ignores the tab and the search', // tooltip only
  'export.csv.hint': 'One row per test, opens in a spreadsheet', // tooltip only
  'export.json.hint': 'All fields, for scripts and other tools', // tooltip only
  'export.report': 'Open report',
  'export.report.hint': 'Preview a Markdown report to paste into a ticket', // tooltip only
  'export.empty.title': 'Nothing to export in this view',
  'export.empty.body': 'No tests match the search "{q}". Choose All tests, or clear the search.',
  'export.empty.bodyNoSearch': 'No tests are in this view. Choose All tests.', // interim
  'export.empty.all': 'Export all tests',
  'report.title': 'Report',
  'report.back': 'Back to tests', // interim (same words as full.back)
  'report.copy': 'Copy Markdown',
  'report.download': 'Download .md',
  'report.view': 'View',
  'report.view.preview': 'Preview',
  'report.view.source': 'Markdown',
  'report.sample': 'This report uses sample data. It says so inside the file.',
  'report.noData.title': 'No results to report yet',
  'report.noData.body': 'Add your files, or try the sample data, and the report appears here.',
  'report.noData.action': 'Add your files', // interim
  'report.noFlaky': 'No Flaky tests in this scope. The report lists the summary only.',
  'report.md.title': 'FlakeLens report',
  'report.md.meta': '{date} · {files} files · {runs} runs · {tests} tests · Scope: {scope}',
  'report.md.scope.all': 'all tests', // interim
  'report.md.scope.view': 'current view', // interim
  'report.md.summary': 'Summary',
  'report.md.counts': '{flaky} Flaky, {unproven} Unproven, {failing} Failing, {stable} Stable, {nodata} Not enough data', // interim wording of the board line
  'report.md.wasted': 'Wasted CI time: {flakyTime} from Flaky tests, up to {unprovenTime} more if the Unproven tests are flaky',
  'report.md.wasted.flakyOnly': 'Wasted CI time: {flakyTime} from Flaky tests', // interim
  'report.md.wasted.unprovenOnly': 'Wasted CI time: up to {unprovenTime} if the Unproven tests are flaky', // interim
  'report.md.wasted.none': 'Wasted CI time: none measured', // interim
  'report.md.duration': '{hours} h {minutes} min', // interim
  'report.md.duration.minutes': '{minutes} min', // interim
  'report.md.top': 'Top Flaky tests',
  'report.md.item': 'Failed {failed} of {total} attempts, mixed results on {commits, plural, one {# commit} other {# commits}} · {minutes} min wasted',
  'report.md.cause': 'Likely cause: {cause} ({level} confidence)', // interim wording of the board line
  'report.md.footer': 'Generated by FlakeLens {version}. Rankings are starting values and are not calibrated. Causes are likely, not certain.',
  'toast.export.csv': 'Downloaded flakelens-tests.csv. {count, plural, one {# test} other {# tests}}.',
  'toast.export.json': 'Downloaded flakelens-tests.json. {count, plural, one {# test} other {# tests}}.', // interim
  'toast.export.md': 'Downloaded flakelens-report.md. {count, plural, one {# test} other {# tests}}.', // interim
  'toast.export.copied': 'Copied the report. Paste it into your ticket.',
  'toast.export.copyFailed': "Couldn't copy. Your browser blocked clipboard access. Download the .md file instead.",

  // Full test page, log viewer and correlations (board 13, DEV-41). Wording follows the board at canvas v78; keys marked
  // (interim) have no confirmed wording yet and wait for the UI/UX chat.
  'full.open': 'Open full view',
  'full.back': 'Back to tests',
  'full.copyName': 'Copy test name',
  'full.copyName.done': 'Test name copied', // interim
  'full.last12': 'Last 12 runs', // interim
  'full.stats.label': 'Stats', // interim
  'full.stat.failed': '{failed} of {total}',
  'full.stat.failed.label': 'attempts failed',
  'full.stat.retry.label': 'passed on retry',
  'full.stat.wasted.label': 'wasted time',
  'full.timeline': 'Run timeline',
  'full.timeline.col.run': 'Run',
  'full.timeline.col.commit': 'Commit',
  'full.timeline.col.when': 'When',
  'full.timeline.col.result': 'Result',
  'full.timeline.col.time': 'Time',
  'full.timeline.showAll': 'Show all {count} runs',
  'full.timeline.openLog': 'Show the log of {run}', // interim
  'full.result.failedRetry': 'Failed, then passed on retry',
  'full.result.failedTwice': 'Failed twice',
  'full.result.failedMany': 'Failed {n} times', // interim
  'log.title': 'Failure log',
  'log.run': 'Run {run}, attempt {n}',
  'log.pick': 'Choose a run', // interim
  'log.search': 'Search the log',
  'log.matches': '{current} of {total}',
  'log.matches.capped': '{current} of {total}+', // interim
  'log.matches.none': 'No matches',
  'log.prev': 'Previous match',
  'log.next': 'Next match',
  'log.wrap': 'Wrap lines',
  'log.copyLine': 'Copy line',
  'log.copyLine.done': 'Line copied', // interim
  'log.range': 'Lines {from} to {to} of {total}',
  'log.large': 'Only the rows you can see are drawn, so scrolling stays smooth. Search covers the whole log.',
  'log.showMore': 'Show more ({count} more characters)',
  'log.showLess': 'Show less', // interim
  'log.region': 'Log for {test}, {run}',
  'log.none.title': 'This run has no log text',
  'log.none.body': 'The report has no error message for this attempt, so there is nothing to show. Pick another run above.',
  'log.noFailures.title': 'No failures in the loaded runs',
  'log.noFailures.body': 'The failure log and its evidence appear when this test fails.',
  'evidence.ok': 'Quoted from the log · line {n}',
  'evidence.bad': 'Not found in the log · line {n}',
  'corr.title': 'What it depends on',
  'corr.dim.browser': 'Browser',
  'corr.dim.shard': 'Shard',
  'corr.dim.os': 'Operating system',
  'corr.dim.hour': 'Time of day',
  'corr.dim.project': 'Project', // confirmed (DEV-40)
  'corr.others.project': 'the other projects', // interim
  'corr.strength.strong': 'Strong',
  'corr.strength.moderate': 'Moderate',
  'corr.strength.weak': 'Weak',
  'corr.finding': 'Fails more on {value}: {a} of {b} attempts, against {c} of {d} elsewhere. A clue, not proof.',
  'corr.finding.project': 'Fails more on {value}: {a} of {b} attempts, against {c} of {d} on {others}. A clue, not proof.', // interim
  'corr.none': 'No clear link ({list}).',
  'corr.none.item': '{value}: {failed} of {attempts}', // interim: the board wrote no colon, but shard values read "1 of 2"
  'corr.notEnough': 'Not enough data yet. Needs {minAttempts} attempts and {minFails} failures; you have {attempts} and {fails}.',
  'corr.notEnough.group': 'Not enough data yet. Each group needs {minGroup} attempts; the smallest has {smallest}.', // interim
  'corr.missing': 'No {dimension} in your files.',
  'corr.missing.browser': 'browser', // interim
  'corr.missing.shard': 'shard', // interim
  'corr.missing.os': 'operating system', // interim
  'corr.missing.hour': 'start times',
  'corr.missing.project': 'project names', // interim: fills {dimension}
  'corr.hour.value': '{hour}:00 UTC', // interim
  'corr.bar': '{failed} of {attempts} · {pct}%',
  'corr.how': 'How this was worked out',
  'corr.how.fisher': "Compared {value} with the rest using Fisher's exact test. Odds ratio {or}, adjusted p {p} (corrected for {n} comparisons). Strength: {strength}.",
  'corr.how.best': "Compared {value} with the rest using Fisher's exact test, corrected for {k} values. Odds ratio {or}, adjusted p {p} (corrected for {n} comparisons). Strength: {strength}.", // interim
  'corr.how.chi': 'Compared the values using a chi-square test. {value} against the rest: odds ratio {or}, adjusted p {p} (corrected for {n} comparisons). Strength: {strength}.', // interim
} as const satisfies Record<string, string>;

export type CopyKey = keyof typeof catalog;
type Params = Record<string, string | number>;

const plural = new Intl.PluralRules('en');

// Index of the "}" that closes the "{" at `open`.
function closing(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '{') depth++;
    else if (s[i] === '}' && --depth === 0) return i;
  }
  throw new Error(`Unbalanced braces in "${s}"`);
}

function param(key: string, name: string, params: Params): string | number {
  const v = params[name];
  if (v !== undefined) return v;
  // Fail loudly in dev and tests; in production show the raw placeholder rather than crash.
  if (!import.meta.env.PROD) throw new Error(`t('${key}'): missing param "${name}"`);
  return `{${name}}`;
}

// Supports {name} and {name, plural, one {…} other {…}} with "#" for the number (ICU subset).
function format(key: string, s: string, params: Params): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '{') {
      out += s[i];
      continue;
    }
    const end = closing(s, i);
    const body = s.slice(i + 1, end);
    const m = /^\s*(\w+)\s*,\s*plural\s*,([\s\S]*)$/.exec(body);
    if (!m) out += String(param(key, body.trim(), params));
    else {
      const n = Number(param(key, m[1]!, params));
      const branches = new Map<string, string>();
      const rest = m[2]!;
      for (let j = 0; j < rest.length; ) {
        const sel = /^\s*(=?\w+)\s*\{/.exec(rest.slice(j));
        if (!sel) break;
        const open = j + sel[0].length - 1;
        const close = closing(rest, open);
        branches.set(sel[1]!, rest.slice(open + 1, close));
        j = close + 1;
      }
      const branch = branches.get(`=${n}`) ?? branches.get(plural.select(n)) ?? branches.get('other') ?? '';
      out += format(key, branch.replaceAll('#', String(n)), params);
    }
    i = end;
  }
  return out;
}

export function t(key: CopyKey, params: Params = {}): string {
  return format(key, catalog[key], params);
}
