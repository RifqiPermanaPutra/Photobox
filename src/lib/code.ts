// Tanpa huruf/angka yang mudah tertukar: I, L, O, 0, 1.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6

export function randomId(length: number, alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789') {
  // Nilai di atas kelipatan terbesar dibuang agar sebarannya rata.
  const limit = 256 - (256 % alphabet.length)
  let out = ''
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < limit && out.length < length) out += alphabet[byte % alphabet.length]
    }
  }
  return out
}

export const newCode = () => randomId(CODE_LENGTH, ALPHABET)

export const cleanCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)

export const isValidCode = (code: string) =>
  code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c))

export const roomUrl = (code: string) => `${location.href.split('#')[0]}#${code}`

/** Kode dari tautan undangan, mis. https://situs/#K7M2QX */
export const codeFromUrl = () => cleanCode(decodeURIComponent(location.hash.slice(1)).replace(/^\//, ''))
