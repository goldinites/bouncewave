import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { ESLint } from 'eslint';

// Keep the report separate from the lint gate. A layout can branch on portrait dozens of
// times while still having only two arrangements for a reviewer to check.
const { total } = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8'));
const eslint = new ESLint({ overrideConfig: { rules: { complexity: 'warn' } } });
const files = await eslint.lintFiles(['src']);
const rows = files.flatMap(({ filePath, messages }) =>
  messages
    .filter(({ ruleId }) => ruleId === 'complexity')
    .map(({ line, message }) => `- \`${relative(process.cwd(), filePath)}:${line}\` ${message}`),
);

console.info('### Vitest coverage\n');
for (const metric of ['lines', 'branches', 'functions', 'statements']) {
  const { pct, covered, total: count } = total[metric];
  console.info(`- ${metric}: ${pct}% (${covered}/${count})`);
}
console.info(`\n### Functions above ESLint’s default complexity limit (${rows.length})\n`);
console.info('For review only. The numbers do not block a merge.\n');
console.info(rows.join('\n'));
