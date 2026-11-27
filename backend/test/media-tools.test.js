import assert from 'node:assert/strict';
import process from 'node:process';
import { test } from 'node:test';
import { runCommand } from '../src/media/media-tools.js';

test('runCommand no interpreta metacaracteres del shell en los argumentos', async () => {
  const payload = 'texto;&|>$(comando)';
  const { stdout } = await runCommand(process.execPath, [
    '-e',
    'process.stdout.write(process.argv[1])',
    payload,
  ]);

  assert.equal(stdout, payload);
});

test('runCommand informa cuando el ejecutable no existe', async () => {
  await assert.rejects(
    runCommand('vigila-herramienta-inexistente', ['-version'], { timeoutMs: 2_000 }),
    (error) => error.code === 'TOOL_NOT_FOUND',
  );
});

test('runCommand detiene un proceso que excede el tiempo máximo', async () => {
  await assert.rejects(
    runCommand(
      process.execPath,
      ['-e', 'setTimeout(() => {}, 5000)'],
      { timeoutMs: 150 },
    ),
    (error) => error.code === 'PROCESS_TIMEOUT',
  );
});
