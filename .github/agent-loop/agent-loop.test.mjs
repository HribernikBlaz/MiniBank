import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { afterCi, parseReview } from './loop.mjs';
import { decide, humanReviews, isSensitive, sensitivePaths } from './policy.mjs';

const small = { type: 'Bug', labels: ['size:small'] };
const pr = (change = {}) => decide({ agentPr: true, labels: [], issues: [small], sensitive: [], agentReview: 'success', approved: false, changesRequested: false, ...change });

test('majhen Bug ali Task s čistim pregledom se združi samodejno', () => {
  assert.equal(pr().auto, true);
  assert.equal(pr({ issues: [{ type: 'Task', labels: ['size:small'] }] }).auto, true);
});

test('brez čistega pregleda ni združitve', () => {
  for (const agentReview of [undefined, 'pending', 'failure', 'error'])
    assert.equal(pr({ agentReview }).state, 'pending');
});

test('človeška potrditev je obvezna in zadošča', () => {
  const cases = [
    { issues: [{ type: 'Bug', labels: ['size:large'] }] },
    { issues: [{ type: 'Bug', labels: ['size:small', 'size:large'] }] },
    { issues: [{ type: 'Feature', labels: ['size:small'] }] },
    { issues: [{ type: undefined, labels: ['size:small'] }] },
    { issues: [{ type: 'Bug', labels: [] }] },
    { issues: [] },
    { issues: [small, small] },
    { labels: ['needs-human'] },
    { sensitive: ['AGENTS.md'] },
  ];
  for (const change of cases) {
    assert.deepEqual([pr(change).state, pr(change).auto], ['pending', false], JSON.stringify(change));
    assert.equal(pr({ ...change, approved: true }).auto, true);
  }
});

test('zahtevani popravki človeka ustavijo združitev, PR človeka se ne združi sam', () => {
  assert.equal(pr({ changesRequested: true, approved: true }).state, 'pending');
  assert.deepEqual([pr({ agentPr: false }).state, pr({ agentPr: false }).auto], ['success', false]);
});

test('potrditev velja samo za zadnji commit', () => {
  const review = (state, commit_id, login = 'ana') => ({ state, commit_id, user: { login } });
  assert.equal(humanReviews([review('APPROVED', 'star')], 'nov').approved, false);
  assert.equal(humanReviews([review('APPROVED', 'nov'), review('COMMENTED', 'nov')], 'nov').approved, true);
  assert.equal(humanReviews([review('APPROVED', 'nov'), review('DISMISSED', 'nov')], 'nov').approved, false);
  assert.equal(humanReviews([review('CHANGES_REQUESTED', 'star')], 'nov').changesRequested, true);
});

test('CODEOWNERS določa občutljive datoteke', () => {
  const paths = sensitivePaths(readFileSync(new URL('../CODEOWNERS', import.meta.url), 'utf8'));
  for (const file of ['.github/workflows/ci-cd.yml', '.github/agent-loop/policy.mjs', 'AGENTS.md', 'backend/MiniBank.Api/Migrations/X.cs'])
    assert.equal(isSensitive(file, paths), true, file);
  for (const file of ['frontend/src/api.ts', 'docs/AGENTS.md', 'backend/MiniBank.Api/Transfers.cs'])
    assert.equal(isSensitive(file, paths), false, file);
  assert.throws(() => sensitivePaths('*.cs @nekdo'));
});

test('zanka nadaljuje samo z veljavnim PR agenta', () => {
  const ci = (change) => afterCi({ agentPr: true, current: true, needsHuman: false, conclusion: 'success', ...change });
  assert.equal(ci(), 'review');
  assert.equal(ci({ conclusion: 'failure' }), 'fix');
  for (const change of [{ agentPr: false }, { current: false }, { needsHuman: true }, { conclusion: 'cancelled' }])
    assert.equal(ci(change), 'none');
});

test('neveljaven odgovor ali najdena težava ni potrditev', () => {
  assert.equal(parseReview(''), null);
  assert.equal(parseReview('{"verdict":"approve"}'), null);
  assert.equal(parseReview('{"verdict":"approve","findings":[{"file":"a","problem":"b"}]}').approved, false);
  assert.equal(parseReview('{"verdict":"approve","summary":"ok","findings":[]}').approved, true);
});
