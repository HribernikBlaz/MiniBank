// Pravila združevanja: izid zapiše kot status `merge-policy` na zadnji commit PR.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const AGENT = 'pullfrog[bot]';
const REPO = process.env.GITHUB_REPOSITORY;
export const NEEDS_HUMAN = 'needs-human';

export function gh(...args) {
  return execFileSync('gh', args, { encoding: 'utf8' });
}

const api = (...args) => JSON.parse(gh('api', ...args));

// --slurp vrne seznam strani.
const pages = (path) => api('--paginate', '--slurp', path).flat();

export function setStatus(sha, context, state, description) {
  // GitHub dovoli največ 140 znakov opisa.
  gh('api', `repos/${REPO}/statuses/${sha}`, '-f', `context=${context}`, '-f', `state=${state}`, '-f', `description=${description.slice(0, 140)}`);
}

export function sensitivePaths(codeowners) {
  const paths = codeowners.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')).map((line) => line.split(/\s+/)[0]);
  const unsupported = paths.find((path) => !path.startsWith('/') || /[*?[\]]/.test(path));
  if (unsupported)
    throw new Error(`Nepodprt vzorec v CODEOWNERS: ${unsupported}`);

  return paths.map((path) => path.slice(1));
}

export function isSensitive(file, paths) {
  return paths.some((path) => (path.endsWith('/') ? file.startsWith(path) : file === path));
}

// Šteje samo zadnja presoja vsakega človeka; komentar ne razveljavi potrditve.
export function humanReviews(reviews, sha) {
  const latest = new Map();
  for (const review of reviews)
    if (review.state !== 'COMMENTED' && review.state !== 'PENDING')
      latest.set(review.user.login, review);

  const all = [...latest.values()];
  return {
    approved: all.some((r) => r.state === 'APPROVED' && r.commit_id === sha),
    changesRequested: all.some((r) => r.state === 'CHANGES_REQUESTED'),
  };
}

export function decide({ agentPr, labels, issues, sensitive, agentReview, approved, changesRequested }) {
  if (!agentPr)
    return { state: 'success', reason: 'PR je odprl človek, združi ga ročno.', auto: false };

  if (changesRequested)
    return { state: 'pending', reason: 'Človek zahteva popravke.', auto: false };

  if (approved)
    return { state: 'success', reason: 'Človek je potrdil zadnjo različico.', auto: true };

  const reasons = [];
  const [issue] = issues;
  if (labels.includes(NEEDS_HUMAN))
    reasons.push(NEEDS_HUMAN);
  if (issues.length !== 1)
    reasons.push('PR mora zapreti natanko en issue');
  else {
    if (!['Bug', 'Task'].includes(issue.type))
      reasons.push(`tip ${issue.type ?? 'ni določen'}`);
    if (!issue.labels.includes('size:small') || issue.labels.includes('size:large'))
      reasons.push('velikost ni size:small');
  }
  if (sensitive.length > 0)
    reasons.push(`občutljive datoteke (${sensitive.length})`);
  if (reasons.length > 0)
    return { state: 'pending', reason: `Potrebna človeška potrditev: ${reasons.join(', ')}.`, auto: false };

  if (agentReview !== 'success')
    return { state: 'pending', reason: 'Čaka na pregled agenta brez najdenih težav.', auto: false };

  return { state: 'success', reason: 'Majhen Bug ali Task s potrjenim pregledom.', auto: true };
}

function closingIssues(number) {
  const query = `query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) {
    closingIssuesReferences(first: 10) { nodes { issueType { name } labels(first: 50) { nodes { name } } } } } } }`;
  const [owner, name] = REPO.split('/');
  const { data } = api('graphql', '-f', `query=${query}`, '-f', `owner=${owner}`, '-f', `name=${name}`, '-F', `number=${number}`);

  return data.repository.pullRequest.closingIssuesReferences.nodes.map((node) => ({ type: node.issueType?.name, labels: node.labels.nodes.map((l) => l.name) }));
}

function canWrite(login) {
  return ['admin', 'write'].includes(api(`repos/${REPO}/collaborators/${login}/permission`).permission);
}

// queueSha: commit v Merge Queue, ki potrebuje svoj status.
export function applyPolicy(number, queueSha) {
  const pr = api(`repos/${REPO}/pulls/${number}`);
  const agentPr = pr.user.login === AGENT;
  const paths = sensitivePaths(readFileSync('.github/CODEOWNERS', 'utf8'));
  const files = pages(`repos/${REPO}/pulls/${number}/files?per_page=100`).flatMap((f) => [f.filename, f.previous_filename ?? []].flat());
  const reviews = pages(`repos/${REPO}/pulls/${number}/reviews?per_page=100`).filter((r) => r.user?.type === 'User' && r.user.login !== pr.user.login && canWrite(r.user.login));
  const statuses = api(`repos/${REPO}/commits/${pr.head.sha}/status?per_page=100`).statuses;

  const result = decide({
    agentPr,
    labels: pr.labels.map((l) => l.name),
    issues: agentPr ? closingIssues(number) : [],
    sensitive: files.filter((file) => isSensitive(file, paths)),
    agentReview: statuses.find((s) => s.context === 'agent-review')?.state,
    ...humanReviews(reviews, pr.head.sha),
  });
  console.log(`PR #${number}: ${result.state}, ${result.reason}`);

  if (queueSha) {
    // V vrsti čakanje nima smisla: PR, ki ne ustreza več, izpade.
    setStatus(queueSha, 'merge-policy', result.state === 'success' ? 'success' : 'failure', result.reason);
    return;
  }

  setStatus(pr.head.sha, 'merge-policy', result.state, result.reason);
  if (!agentPr || pr.state !== 'open')
    return;

  try {
    if (result.auto)
      gh('pr', 'merge', String(number), '--repo', REPO, '--auto', '--match-head-commit', pr.head.sha);
    else if (pr.auto_merge)
      gh('pr', 'merge', String(number), '--repo', REPO, '--disable-auto');
  } catch (error) {
    // Status je že zapisan in varuje main; PR lahko v vrsto doda človek.
    console.log(`::warning::Samodejne združitve ni bilo mogoče nastaviti: ${error.stderr ?? error.message}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { PR_NUMBER, QUEUE_REF, QUEUE_SHA } = process.env;
  const number = PR_NUMBER || QUEUE_REF?.match(/\/pr-(\d+)-/)?.[1];
  if (!/^\d+$/.test(number ?? ''))
    throw new Error('Številke PR ni mogoče določiti.');

  applyPolicy(Number(number), QUEUE_SHA);
}
