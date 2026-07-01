import mammoth from 'mammoth'
import pdfParse from 'pdf-parse'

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
