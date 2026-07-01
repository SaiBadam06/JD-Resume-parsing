// Self-check: JSON fence stripping works correctly
function stripFences(text: string): string {
  return text.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()
}

function demo() {
  const withFences = '```json\n{"score": 85}\n```'
  const withoutFences = '{"score": 85}'

  const r1 = JSON.parse(stripFences(withFences))
  console.assert(r1.score === 85, 'fence stripping failed')

  const r2 = JSON.parse(stripFences(withoutFences))
  console.assert(r2.score === 85, 'plain JSON failed')

  console.log('✅ gemini fence-strip self-check passed')
}

demo()
