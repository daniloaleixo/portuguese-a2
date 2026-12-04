import { expect, test } from 'vitest'
import { audioName } from '@/lib/deck/audio-name'

test('matches the Python build_deck.py name', () => {
  expect(audioName('a praia')).toBe('ptbr_510ff8d046b6769d.mp3')
})
