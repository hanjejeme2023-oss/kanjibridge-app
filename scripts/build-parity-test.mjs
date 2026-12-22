// Parity compares a signed-out app with app v2, independent of local/CI auth env.
import { spawnSync } from 'node:child_process';
const result = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build',
  '--mode', 'parity-test', '--outDir', 'test-results/parity-dist'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
});
process.exitCode = result.status ?? 1;
