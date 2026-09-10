import { describe, expect, it } from 'vitest'
import { createEmbedLoadQueue } from './embedLoadQueue'

describe('createEmbedLoadQueue', () => {
  it('starts jobs in FIFO order and caps active jobs at the configured limit', () => {
    const queue = createEmbedLoadQueue(2)
    const started: string[] = []
    const finishes: Record<string, () => void> = {}

    queue.enqueue((finish) => {
      started.push('first')
      finishes.first = finish
    })
    queue.enqueue((finish) => {
      started.push('second')
      finishes.second = finish
    })
    queue.enqueue((finish) => {
      started.push('third')
      finishes.third = finish
    })

    expect(started).toEqual(['first', 'second'])

    finishes.first!()
    expect(started).toEqual(['first', 'second', 'third'])

    finishes.second!()
    finishes.third!()
    expect(started).toEqual(['first', 'second', 'third'])
  })

  it('cancels queued jobs and releases running jobs', () => {
    const queue = createEmbedLoadQueue(1)
    const started: string[] = []
    let runningFinish: (() => void) | undefined

    const cancelRunning = queue.enqueue((finish) => {
      started.push('running')
      runningFinish = finish
    })
    const cancelQueued = queue.enqueue(() => {
      started.push('queued')
    })

    cancelQueued()
    cancelQueued()
    expect(started).toEqual(['running'])

    cancelRunning()
    cancelRunning()
    expect(started).toEqual(['running'])

    runningFinish!()
    runningFinish!()
    queue.enqueue(() => {
      started.push('after-cancel')
    })
    expect(started).toEqual(['running', 'after-cancel'])
  })

  it('does not over-release a slot when finish and cancel repeat', () => {
    const queue = createEmbedLoadQueue(1)
    const started: string[] = []
    let firstFinish: (() => void) | undefined
    let secondFinish: (() => void) | undefined

    const cancelFirst = queue.enqueue((finish) => {
      started.push('first')
      firstFinish = finish
    })
    queue.enqueue((finish) => {
      started.push('second')
      secondFinish = finish
    })
    queue.enqueue(() => {
      started.push('third')
    })

    firstFinish!()
    firstFinish!()
    cancelFirst()
    expect(started).toEqual(['first', 'second'])

    secondFinish!()
    expect(started).toEqual(['first', 'second', 'third'])
  })
})
