// Zanka po CI/CD: pregled ločenega agenta, največ trije popravki, nato needs-human.
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { NEEDS_HUMAN, applyPolicy, gh, setStatus } from './policy.mjs';

export const MAX_FIXES = 3;
const FIX_MARKER = '<!-- agent-loop:fix -->';
const { GITHUB_REPOSITORY: REPO, GITHUB_OUTPUT, PR_NUMBER, HEAD_SHA, CI_CONCLUSION, CI_URL, REVIEW_RESULT } = process.env;

export function afterCi({ agentPr, current, needsHuman, conclusion }) {
  if (!agentPr || !current || needsHuman)
    return 'none';
  if (conclusion === 'success')
    return 'review';

  return ['failure', 'timed_out'].includes(conclusion) ? 'fix' : 'none';
}

// Nepopoln ali neveljaven odgovor pregledovalca ni potrditev.
export function parseReview(text) {
  try {
    const review = JSON.parse(text);
    if (!['approve', 'changes'].includes(review.verdict) || !Array.isArray(review.findings))
      return null;

    return { approved: review.verdict === 'approve' && review.findings.length === 0, summary: review.summary ?? '', findings: review.findings };
  } catch {
    return null;
  }
}

const output = (name, value) => appendFileSync(GITHUB_OUTPUT, `${name}=${value}\n`);
const readPr = (number) => JSON.parse(gh('api', `repos/${REPO}/pulls/${number}`));
// Omemba bi lahko sprožila nov zagon agenta mimo omejitve popravkov.
const comment = (number, body) => gh('pr', 'comment', String(number), '--repo', REPO, '--body', body.replaceAll('@', '@\u200b'));

function handOver(number, reason) {
  gh('api', `repos/${REPO}/issues/${number}/labels`, '-f', `labels[]=${NEEDS_HUMAN}`);
  comment(number, `## ✋ Potreben je človek\n\n${reason}`);
}

function requestFix(number, problem) {
  const comments = JSON.parse(gh('api', '--paginate', '--slurp', `repos/${REPO}/issues/${number}/comments?per_page=100`)).flat();
  const fixes = comments.filter((c) => c.user.login === 'github-actions[bot]' && c.body.includes(FIX_MARKER)).length;
  if (fixes >= MAX_FIXES) {
    handOver(number, `Agent je porabil vse popravke (${MAX_FIXES}).\n\n${problem}`);
    return;
  }

  comment(number, `${FIX_MARKER}\n## 🔧 Popravek ${fixes + 1}/${MAX_FIXES}\n\n${problem}`);
  output('next', 'fix');
}

function prepare() {
  const [pr] = JSON.parse(gh('api', `repos/${REPO}/commits/${HEAD_SHA}/pulls`)).filter((p) => p.state === 'open');
  if (!pr)
    return;

  const next = afterCi({
    agentPr: pr.user.login === 'pullfrog[bot]',
    current: pr.head.sha === HEAD_SHA,
    needsHuman: pr.labels.some((l) => l.name === NEEDS_HUMAN),
    conclusion: CI_CONCLUSION,
  });
  output('pr', pr.number);
  if (next === 'fix')
    requestFix(pr.number, `Cevovod ni uspel: [dnevnik zagona](${CI_URL}).`);
  else if (next === 'review')
    output('next', 'review');
}

function verdict() {
  const pr = readPr(PR_NUMBER);
  // Med pregledom je prišel nov commit; njegov cevovod sproži nov pregled.
  if (pr.head.sha !== HEAD_SHA)
    return;

  const review = parseReview(REVIEW_RESULT);
  if (!review) {
    setStatus(HEAD_SHA, 'agent-review', 'error', 'Pregled ni vrnil veljavnega rezultata.');
    handOver(PR_NUMBER, 'Pregled agenta ni uspel (napaka ali porabljena omejitev naročnine).');
  } else if (review.approved) {
    setStatus(HEAD_SHA, 'agent-review', 'success', 'Pregled ni našel težav.');
    comment(PR_NUMBER, `## ✅ Pregled agenta: brez težav\n\n${review.summary}\n\nPregledan commit: ${HEAD_SHA}`);
  } else {
    setStatus(HEAD_SHA, 'agent-review', 'failure', `Najdene težave: ${review.findings.length}`);
    const list = review.findings.map((f) => `- \`${f.file}\`: ${f.problem}`).join('\n');
    requestFix(PR_NUMBER, `Pregled agenta: ${review.summary}\n\n${list}`);
  }

  applyPolicy(Number(PR_NUMBER));
}

function finish() {
  if (readPr(PR_NUMBER).head.sha !== HEAD_SHA)
    return;

  handOver(PR_NUMBER, 'Agent popravka ni oddal (napaka ali porabljena omejitev naročnine).');
  applyPolicy(Number(PR_NUMBER));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  ({ prepare, verdict, finish })[process.argv[2]]();
