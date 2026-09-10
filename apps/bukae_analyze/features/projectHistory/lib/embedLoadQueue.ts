type EmbedLoadStart = (finish: () => void) => void

type Job = {
  start: EmbedLoadStart
  state: 'pending' | 'active' | 'done'
  finish: () => void
}

export function createEmbedLoadQueue(maxConcurrent = 2) {
  const concurrency = Number.isFinite(maxConcurrent) ? Math.max(1, Math.floor(maxConcurrent)) : 1
  const pending: Job[] = []
  let activeCount = 0

  const drain = () => {
    while (activeCount < concurrency && pending.length > 0) {
      const job = pending.shift()!
      if (job.state !== 'pending') continue

      job.state = 'active'
      activeCount += 1
      job.start(job.finish)
    }
  }

  const enqueue = (start: EmbedLoadStart) => {
    const job: Job = {
      start,
      state: 'pending',
      finish: () => {
        if (job.state !== 'active') return
        job.state = 'done'
        activeCount -= 1
        drain()
      },
    }

    pending.push(job)
    drain()

    return () => {
      if (job.state === 'pending') {
        job.state = 'done'
        const index = pending.indexOf(job)
        if (index >= 0) pending.splice(index, 1)
        return
      }

      job.finish()
    }
  }

  return { enqueue }
}
