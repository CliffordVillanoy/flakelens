import { test } from '@playwright/test';

// THROWAWAY (DEV-55): this file exists only on the branch throwaway/artifact-check and is never merged. It makes one CI run
// that holds error text, so the report scrub and verify steps can be checked on a real artifact. Every string below is fake.
const planted = [
  'contact someone@example.invalid',
  'at /home/runner/work/throwaway/src/file.ts:12',
  String.raw`and C:\Users\someone\project\file.ts`,
  'Authorization: Basic dXNlcjpwYXNz',
  'api_key=notarealvalue123',
].join('; ');
const longLine = 'plain text for the cap path '.repeat(110); // about 3,000 characters

test('throwaway: always fails with planted fake text', () => {
  throw new Error(`deliberate failure for the DEV-55 artifact check: ${planted}\n${longLine}`);
});

test('throwaway: fails on the first attempt and passes on the retry', ({}, testInfo) => {
  if (testInfo.retry === 0) throw new Error(`deliberate first-attempt failure: ${planted}`);
});
