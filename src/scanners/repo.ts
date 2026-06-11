import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';
import type { CommandHints, PackageManager, RepoScan } from '../types.js';

const ignoredDirectories = new Set(['.git', 'node_modules', 'dist', 'build', '.next', '.venv', 'venv', '__pycache__', 'coverage', 'target']);

export async function scanRepository(root: string): Promise<RepoScan> {
  const entries = await safeList(root);
  const fileNames = new Set(entries.files.map((file) => basename(file)));
  const packageJson = await readJson(join(root, 'package.json')) as { scripts?: Record<string, string>; dependencies?: Record<string, string>; devDependencies?: Record<string, string> } | null;
  const pyproject = await readText(join(root, 'pyproject.toml'));

  const languages = detectLanguages(fileNames, entries.files);
  const packageManagers = detectPackageManagers(fileNames);
  const frameworks = detectFrameworks(packageJson, pyproject, fileNames);
  const commands = inferCommands(packageManagers, packageJson, fileNames, pyproject);

  return {
    root,
    name: basename(root),
    languages,
    packageManagers,
    frameworks,
    importantFiles: entries.files.slice(0, 80).map((file) => relative(root, file).replaceAll('\\\\', '/')),
    directories: entries.directories.slice(0, 40).map((dir) => relative(root, dir).replaceAll('\\\\', '/')),
    commands,
    risks: inferRisks(fileNames, commands, entries.files),
  };
}

async function safeList(root: string, depth = 0): Promise<{ files: string[]; directories: string[] }> {
  if (depth > 3) return { files: [], directories: [] };
  let dirents;
  try {
    dirents = await readdir(root, { withFileTypes: true });
  } catch {
    return { files: [], directories: [] };
  }

  const files: string[] = [];
  const directories: string[] = [];
  for (const dirent of dirents) {
    const fullPath = join(root, dirent.name);
    if (dirent.isDirectory()) {
      if (ignoredDirectories.has(dirent.name)) continue;
      directories.push(fullPath);
      const nested = await safeList(fullPath, depth + 1);
      files.push(...nested.files);
      directories.push(...nested.directories);
    } else if (dirent.isFile()) {
      files.push(fullPath);
    }
  }
  return { files, directories };
}

function detectLanguages(fileNames: Set<string>, files: string[]): string[] {
  const extensions = files.map((file) => file.split('.').pop()?.toLowerCase());
  const languageChecks: Array<[string, boolean]> = [
    ['TypeScript', extensions.includes('ts') || extensions.includes('tsx')],
    ['JavaScript', extensions.includes('js') || extensions.includes('jsx') || fileNames.has('package.json')],
    ['Python', extensions.includes('py') || fileNames.has('pyproject.toml') || fileNames.has('requirements.txt')],
    ['Rust', extensions.includes('rs') || fileNames.has('Cargo.toml')],
    ['Go', extensions.includes('go') || fileNames.has('go.mod')],
    ['Java', extensions.includes('java') || fileNames.has('pom.xml') || fileNames.has('build.gradle')],
    ['Ruby', extensions.includes('rb') || fileNames.has('Gemfile')],
  ];
  return languageChecks.filter(([, present]) => present).map(([language]) => language);
}

function detectPackageManagers(fileNames: Set<string>): PackageManager[] {
  const managers: PackageManager[] = [];
  if (fileNames.has('pnpm-lock.yaml')) managers.push('pnpm');
  if (fileNames.has('yarn.lock')) managers.push('yarn');
  if (fileNames.has('bun.lockb') || fileNames.has('bun.lock')) managers.push('bun');
  if (fileNames.has('package-lock.json') || fileNames.has('package.json')) managers.push('npm');
  if (fileNames.has('pyproject.toml')) managers.push('poetry');
  if (fileNames.has('uv.lock')) managers.push('uv');
  if (fileNames.has('requirements.txt')) managers.push('pip');
  if (fileNames.has('Cargo.toml')) managers.push('cargo');
  if (fileNames.has('go.mod')) managers.push('go');
  return managers.length ? [...new Set(managers)] : ['unknown'];
}

function detectFrameworks(packageJson: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } | null, pyproject: string | null, fileNames: Set<string>): string[] {
  const deps = { ...(packageJson?.dependencies ?? {}), ...(packageJson?.devDependencies ?? {}) };
  const frameworks = [
    ['Next.js', 'next' in deps],
    ['React', 'react' in deps],
    ['Vue', 'vue' in deps],
    ['Svelte', 'svelte' in deps],
    ['Express', 'express' in deps],
    ['Vite', 'vite' in deps || fileNames.has('vite.config.ts') || fileNames.has('vite.config.js')],
    ['FastAPI', pyproject?.includes('fastapi') ?? false],
    ['Django', pyproject?.includes('django') ?? false],
    ['Pytest', pyproject?.includes('pytest') ?? false],
  ];
  return frameworks.filter(([, present]) => present).map(([framework]) => String(framework));
}

function inferCommands(packageManagers: PackageManager[], packageJson: { scripts?: Record<string, string> } | null, fileNames: Set<string>, pyproject: string | null): CommandHints {
  const primary = packageManagers[0] ?? 'unknown';
  const run = primary === 'pnpm' ? 'pnpm' : primary === 'yarn' ? 'yarn' : primary === 'bun' ? 'bun' : 'npm run';
  const scripts = packageJson?.scripts ?? {};
  const command = (script: string) => primary === 'npm' ? `npm run ${script}` : `${run} ${script}`;

  const hints: CommandHints = { install: [], dev: [], build: [], test: [], lint: [], format: [] };
  if (packageJson) {
    hints.install.push(primary === 'pnpm' ? 'pnpm install' : primary === 'yarn' ? 'yarn install' : primary === 'bun' ? 'bun install' : 'npm install');
    for (const script of Object.keys(scripts)) {
      if (/^(dev|start)$/.test(script)) hints.dev.push(command(script));
      if (/build/.test(script)) hints.build.push(command(script));
      if (/test|spec/.test(script)) hints.test.push(command(script));
      if (/lint/.test(script)) hints.lint.push(command(script));
      if (/format|prettier/.test(script)) hints.format.push(command(script));
    }
  }
  if (fileNames.has('requirements.txt')) hints.install.push('python -m pip install -r requirements.txt');
  if (pyproject) hints.install.push('python -m pip install -e .');
  if (pyproject?.includes('pytest')) hints.test.push('pytest');
  if (fileNames.has('Makefile')) {
    hints.build.push('make build');
    hints.test.push('make test');
  }
  if (fileNames.has('Cargo.toml')) {
    hints.build.push('cargo build');
    hints.test.push('cargo test');
  }
  if (fileNames.has('go.mod')) {
    hints.build.push('go build ./...');
    hints.test.push('go test ./...');
  }
  return hints;
}

function inferRisks(fileNames: Set<string>, commands: CommandHints, files: string[]): string[] {
  const risks: string[] = [];
  if (!fileNames.has('README.md') && !fileNames.has('readme.md')) risks.push('Missing README makes onboarding and agent context weaker.');
  if (!fileNames.has('LICENSE')) risks.push('Missing LICENSE can reduce open-source adoption.');
  if (!commands.test.length) risks.push('No obvious test command found; agents need a safe verification loop.');
  if (!commands.lint.length) risks.push('No obvious lint command found; code style may drift during agent contributions.');
  if (!files.some((file) => basename(file).toLowerCase().includes('contributing'))) risks.push('No CONTRIBUTING guide found for humans or agents.');
  return risks;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

async function readJson(path: string): Promise<unknown | null> {
  try {
    return JSON.parse(stripBom(await readFile(path, 'utf8')));
  } catch {
    return null;
  }
}

async function readText(path: string): Promise<string | null> {
  try {
    await stat(path);
    return stripBom(await readFile(path, 'utf8'));
  } catch {
    return null;
  }
}

