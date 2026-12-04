import { expect, test } from 'vitest'
import { mergeOrder, roundRobin } from '@/lib/deck/order'

test('roundRobin interleaves topics', () => {
  expect(roundRobin([['a', 'b', 'c'], ['x'], ['p', 'q']])).toEqual(['a', 'x', 'p', 'b', 'q', 'c'])
})

test('mergeOrder keeps positions, drops removed, appends new', () => {
  expect(mergeOrder(['b', 'a', 'gone'], [['a', 'b', 'new1'], ['new2']])).toEqual(['b', 'a', 'new1', 'new2'])
})

test('mergeOrder compares lowercased', () => {
  expect(mergeOrder(['Oi'], [['oi']])).toEqual(['oi'])
})

test('mergeOrder dedupes kept headwords that differ only in case', () => {
  expect(mergeOrder(['Oi', 'casa', 'oi', 'OI'], [['oi', 'casa']])).toEqual(['oi', 'casa'])
})
