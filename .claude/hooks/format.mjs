// PostToolUse hook: po urejanju zažene formatter oziroma linter samo za spremenjeno datoteko.
// Izhod 2 vrne napake agentu.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, join, relative, resolve } from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? input.cwd);
const file = input.tool_input?.file_path;
if (!file)
  process.exit(0);

const path = relative(root, resolve(root, file)).replaceAll('\\', '/');
if (!existsSync(join(root, path)))
  process.exit(0);

const env = { ...process.env };
let command, args, cwd = root;
if (/^backend\/.*\.cs$/.test(path) && !path.includes('/Migrations/')) {
  const local = join(root, '.tools', 'dotnet');
  if (existsSync(local)) {
    const key = Object.keys(env).find(name => name.toUpperCase() === 'PATH') ?? 'PATH';
    env.DOTNET_ROOT = local;
    env[key] = local + delimiter + env[key];
  }
  command = existsSync(local) ? join(local, process.platform === 'win32' ? 'dotnet.exe' : 'dotnet') : 'dotnet';
  args = ['format', 'MiniBank.slnx', '--no-restore', '--include', path];
} else if (/^frontend\/src\/.*\.tsx?$/.test(path)) {
  cwd = join(root, 'frontend');
  command = process.execPath;
  args = [join('node_modules', 'eslint', 'bin', 'eslint.js'), '--fix', '--max-warnings', '0', path.slice('frontend/'.length)];
} else {
  process.exit(0);
}

const result = spawnSync(command, args, { cwd, env, encoding: 'utf8' });
if (result.status !== 0) {
  console.error(`Lint/format ni uspel za ${path}:\n${result.stdout ?? ''}${result.stderr ?? ''}${result.error?.message ?? ''}`);
  process.exit(2);
}
