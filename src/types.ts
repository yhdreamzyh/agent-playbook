export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun' | 'pip' | 'poetry' | 'uv' | 'cargo' | 'go' | 'unknown';

export interface CommandHints {
  install: string[];
  dev: string[];
  build: string[];
  test: string[];
  lint: string[];
  format: string[];
}

export interface RepoScan {
  root: string;
  name: string;
  languages: string[];
  packageManagers: PackageManager[];
  frameworks: string[];
  importantFiles: string[];
  directories: string[];
  commands: CommandHints;
  risks: string[];
}

export interface ReadmeCommandCheck {
  command: string;
  status: 'ok' | 'missing-script' | 'unknown';
  reason: string;
}
