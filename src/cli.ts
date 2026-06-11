import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { checkReadmeCommands } from './checks/readme-commands.js';
import { generateAgentsMd, starterTasks } from './generators/agents-md.js';
import { scanRepository } from './scanners/repo.js';

const help = `agent-playbook

Make any repository AI-agent ready in 60 seconds.

Usage:
  agent-playbook scan [path]
  agent-playbook write [path] [--output AGENTS.md]
  agent-playbook tasks [path]
  agent-playbook check [path]

Examples:
  agent-playbook scan .
  agent-playbook write .
  agent-playbook check ../my-repo
`;

export async function main(argv = process.argv): Promise<void> {
  const [, , command = 'help', maybePath = '.', ...flags] = argv;
  const root = resolve(process.cwd(), maybePath.startsWith('--') ? '.' : maybePath);

  if (command === 'help' || command === '--help' || command === '-h') {
    console.log(help);
    return;
  }

  if (command === 'scan') {
    const scan = await scanRepository(root);
    console.log(JSON.stringify(scan, null, 2));
    return;
  }

  if (command === 'write') {
    const outputIndex = flags.indexOf('--output');
    const output = outputIndex >= 0 ? flags[outputIndex + 1] : 'AGENTS.md';
    if (!output) throw new Error('Missing value after --output');
    const scan = await scanRepository(root);
    await writeFile(resolve(root, output), generateAgentsMd(scan), 'utf8');
    console.log(`Wrote ${output}`);
    return;
  }

  if (command === 'tasks') {
    const scan = await scanRepository(root);
    for (const task of starterTasks(scan)) console.log(`- ${task}`);
    return;
  }

  if (command === 'check') {
    const checks = await checkReadmeCommands(root);
    if (!checks.length) {
      console.log('No README commands found to check.');
      return;
    }
    let failures = 0;
    for (const check of checks) {
      const icon = check.status === 'ok' ? '✓' : check.status === 'missing-script' ? '✗' : '?';
      if (check.status === 'missing-script') failures += 1;
      console.log(`${icon} ${check.command} — ${check.reason}`);
    }
    if (failures > 0) process.exitCode = 1;
    return;
  }

  throw new Error(`Unknown command: ${command}\n\n${help}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main(process.argv).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}

