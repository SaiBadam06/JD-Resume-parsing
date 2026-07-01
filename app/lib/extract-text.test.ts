import { extractText } from './extract-text'

async function demo() {
  const text = 'Hello, this is a test resume.'
  const buffer = Buffer.from(text, 'utf-8')
  const result = await extractText(buffer, 'resume.txt')
  console.assert(result === text, `Expected "${text}", got "${result}"`)
  console.log('✅ extract-text self-check passed')
}

demo().catch(console.error)
