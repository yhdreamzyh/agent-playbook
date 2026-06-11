import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ReadmeCommandCheck } from '../types.js';

const fencedCommandPattern = /```(?:bash|sh|shell|zsh|powershell|ps1)?\n([\s\S]*?)```/gi;
const inlineCommandPattern = /`((?:npm|pnpm|yarn|bun|python|pytest|make|cargo|go)\s+[^`]+)`/gi;

export async function checkReadmeCommands(root: string): Promise<ReadmeCommandCheck[]> {
  const readme = await readReadme(root);
  if (!readme) return [];
  const scripts = await readPackageScripts(root);
  const commands = extractCommands(readme);
  return commands.map((command) => evaluateCommand(command, scripts));
}

function extractCommands(markdown: string): string[] {
  const commands = new Set<string>();
  for (const match of markdown.matchAll(fencedCommandPattern)) {
    for (const line of match[1].split('\n')) {
      const trimmed = line.trim().replace(/^[$>]\s*/, '');
      if (/^(npm|pnpm|yarn|bun|python|pytest|make|cargo|go)\b/.test(trimmed)) commands.add(trimmed);
    }
  }
  for (const match of markdown.matchAll(inlineCommandPattern)) commands.add(match[1].trim());
  return [...commands];
}

function evaluateCommand(command: string, scripts: Set<string>): ReadmeCommandCheck {
  const scriptMatch = command.match(/^(?:npm run|pnpm|yarn|bun)\s+([\w:-]+)/);
  if (!scriptMatch) {
    return { command, status: 'unknown', reason: 'Command is not a package.json script or cannot be statically verified.' };
  }
  const script = scriptMatch[1];
  if (['install', 'add', 'dlx', 'x'].includes(script)) {
    return { command, status: 'unknown', reason: 'Package manager built-in command.' };
  }
  return scripts.has(script)
    ? { command, status: 'ok', reason: `Found script \`${script}\` in package.json.` }
    : { command, status: 'missing-script', reason: `No \`${script}\` script found in package.json.` };
}

async function readReadme(root: string): Promise<string | null> {
  for (const name of ['README.md', 'readme.md']) {
    try {
      return await readFile(join(root, name), 'utf8');
    } catch {}
  }
  return null;
}

async function readPackageScripts(root: string): Promise<Set<string>> {
  try {
    const packageJson = JSON.parse(stripBom(await readFile(join(root, 'package.json'), 'utf8'))) as { scripts?: Record<string, string> };
    return new Set(Object.keys(packageJson.scripts ?? {}));
  } catch {
    return new Set();
  }
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

