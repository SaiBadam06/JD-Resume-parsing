// ponytail: minimal self-check for extractGithubLinks — run with: npx tsx app/lib/github.check.mjs
import assert from 'node:assert'
import { extractGithubLinks } from './github.ts'

const { repos, users } = extractGithubLinks(`
  Profile: https://github.com/jane-doe
  Repo: github.com/jane-doe/cool-project.git, also see https://github.com/acme/api-server.
  Site page: https://github.com/topics/nextjs
  Dup: github.com/jane-doe/cool-project
`)

assert.deepStrictEqual(repos.sort(), ['acme/api-server', 'jane-doe/cool-project'])
assert.deepStrictEqual(users, ['jane-doe'])
console.log('github.check: OK')
