import { spawnSync } from 'node:child_process'

const specs = {
  final: [],
  input: ['e2e/specs/input.spec.ts'],
  'ai-analysis': ['e2e/specs/ai-analysis.spec.ts'],
  setup: ['e2e/specs/setup.spec.ts'],
  pt1: ['e2e/specs/pt1.spec.ts'],
  chatbot: ['e2e/specs/chatbot.spec.ts'],
  'ai-planning': ['e2e/specs/pt1.spec.ts', 'e2e/specs/chatbot.spec.ts'],
  'shooting-guide': ['e2e/specs/shooting-guide.spec.ts'],
}

const args = process.argv.slice(2)
const mode = args.includes('--ci') ? 'ci' : 'local'
const scenario = args.find((arg) => !arg.startsWith('--')) ?? 'final'
const selectedSpecs = specs[scenario]

if (!selectedSpecs) {
  console.error(`Unknown E2E scenario: ${scenario}`)
  console.error(`Available scenarios: ${Object.keys(specs).join(', ')}`)
  process.exit(1)
}

const playwrightArgs = ['test', ...selectedSpecs]

if (mode === 'local') {
  playwrightArgs.push('--headed', '--workers=1')
}

if (mode === 'ci' && scenario === 'final') {
  playwrightArgs.push('--workers=1')
}

const result = spawnSync('playwright', playwrightArgs, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
})

process.exit(result.status ?? 1)
