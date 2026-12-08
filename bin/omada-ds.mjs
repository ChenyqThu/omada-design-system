#!/usr/bin/env node
/**
 * Omada Design System — single CLI entry for every skill command.
 *
 * Usage:
 *   omada-ds <command> [args...]   run a command (args pass through unchanged)
 *   omada-ds root                  print the package root (for reading core/, adapters/, samples/)
 *   omada-ds help                  list commands
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const COMMANDS = {
  'build-artifact': 'scripts/build-artifact.mjs',
  'build-flow': 'scripts/build-flow.mjs',
  'build-radar': 'scripts/build-radar.mjs',
  'build-timeline': 'scripts/build-timeline.mjs',
  'verify-artifact': 'scripts/verify-artifact.mjs',
  'export-pptx': 'scripts/export-pptx.mjs',
  'export-pdf': 'scripts/export-pdf.mjs',
  'generate-qr': 'scripts/generate-qr.mjs',
  'query-assets': 'scripts/query-assets.mjs',
  'drawio-extract': 'scripts/drawio-extract.mjs',
  'mermaid-extract': 'scripts/mermaid-extract.mjs',
  'build-stage': 'adapters/stage/scripts/build_stage.mjs',
  'build-stage-map': 'adapters/stage/scripts/build_stage_map.mjs',
  'serve-mcp': 'mcp/server.mjs',
  'mcp-auth': 'mcp/admin-cli.mjs',
};

const [command, ...args] = process.argv.slice(2);

if (command === 'root') {
  console.log(ROOT);
} else if (Object.hasOwn(COMMANDS, command ?? '')) {
  const result = spawnSync(process.execPath, [path.join(ROOT, COMMANDS[command]), ...args], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
} else {
  const isHelp = !command || ['help', '--help', '-h'].includes(command);
  const usage = `Usage: omada-ds <command> [args...]\n\nCommands:\n  root\n  ${Object.keys(COMMANDS).join('\n  ')}`;
  if (isHelp) {
    console.log(usage);
  } else {
    console.error(`Unknown command: ${command}\n\n${usage}`);
    process.exit(1);
  }
}
