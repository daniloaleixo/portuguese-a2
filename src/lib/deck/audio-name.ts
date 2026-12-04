import { createHash } from 'node:crypto'

// Build-time only. Must match audio_name() in scripts/build_deck.py.
export function audioName(text: string): string {
  const digest = createHash('sha1').update(`pt-BR-FranciscaNeural|${text}`, 'utf8').digest('hex').slice(0, 16)
  return `ptbr_${digest}.mp3`
}
