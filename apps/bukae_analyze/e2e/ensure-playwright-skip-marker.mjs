import { execFileSync } from 'node:child_process'

const message = execFileSync('git', ['log', '-1', '--pretty=%B'], {
  encoding: 'utf8',
})

if (!/\[(skip-playwright|skip-e2e)\]/i.test(message)) {
  console.error('CI Playwright skip requires [skip-playwright] or [skip-e2e] in the latest commit message.')
  console.error('Amend the latest commit message before running this command.')
  process.exit(1)
}
