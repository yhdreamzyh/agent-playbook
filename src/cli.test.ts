import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { scanRepository } from './scanners/repo.js';
import { generateAgentsMd } from './generators/agents-md.js';
import { checkReadmeCommands } from './checks/readme-commands.js';

test('scans a TypeScript repo and generates an agent playbook', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agent-playbook-'));
  try {
    await writeFile(join(root, 'package.json'), JSON.stringify({ scripts: { build: 'tsc', test: 'node --test', lint: 'eslint .' }, devDependencies: { typescript: '^5.0.0' } }));
    await writeFile(join(root, 'README.md'), '```bash\nnpm run build\nnpm run missing\n```');
    const scan = await scanRepository(root);
    assert.equal(scan.languages.includes('JavaScript'), true);
    assert.equal(scan.commands.build.includes('npm run build'), true);
    const playbook = generateAgentsMd(scan);
    assert.match(playbook, /Everyday Commands/);
    const checks = await checkReadmeCommands(root);
    assert.equal(checks.some((check) => check.status === 'missing-script'), true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
