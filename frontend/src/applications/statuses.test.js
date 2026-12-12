import { describe, expect, it } from 'vitest'

import { STATUSES, STATUS_STYLES } from './statuses'

describe('status styles', () => {
  it('has a style for every status and nothing extra', () => {
    expect(Object.keys(STATUS_STYLES).sort()).toEqual([...STATUSES].sort())
  })

  it('uses only palette colours, never the old default colours', () => {
    const oldColour = /\b(?:slate|indigo|blue|purple|teal|amber|green|red|gray|white)(?:-\d{2,3})?\b/

    for (const [status, classes] of Object.entries(STATUS_STYLES)) {
      expect(classes, status).not.toMatch(oldColour)
    }
  })
})