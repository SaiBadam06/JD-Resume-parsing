import mammoth from 'mammoth'
// ponytail: require() avoids moduleResolution:bundler conflict with pdf-parse's export= syntax
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse') as (b: Buffer) => Promise<{ text: string }>

export async function extractText(buffer: Buffer, filename: string): Promise<string> {
  const ext = filename.split('.').pop()?.toLowerCase()

  if (ext === 'pdf') {
    const data = await pdfParse(buffer)
    return data.text.trim()
  }

  if (ext === 'docx') {
    const result = await mammoth.extractRawText({ buffer })
    return result.value.trim()
  }

  // txt or any other format — treat as plain text
  return buffer.toString('utf-8').trim()
}
