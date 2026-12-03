import { describe, expect, it, vi } from 'vitest'
import { createHighlighterLoader, type Highlight } from './loadHighlighter'

const highlight: Highlight = () => []

describe('createHighlighterLoader', () => {
  it('처음 필요할 때 한 번만 불러오고, 이후에는 바로 돌려준다', async () => {
    const importer = vi.fn(async () => ({ highlight }))
    const loader = createHighlighterLoader(importer)
    expect(importer).not.toHaveBeenCalled() // 만들기만 해서는 불러오지 않는다
    expect(loader.peek()).toBeNull()

    const [a, b] = await Promise.all([loader.load(), loader.load()])
    expect(a).toBe(highlight)
    expect(b).toBe(highlight)
    expect(loader.peek()).toBe(highlight)
    await loader.load()
    expect(importer).toHaveBeenCalledTimes(1)
  })

  it('불러오지 못하면 예외 없이 null이고, 다시 요청하지 않는다', async () => {
    const importer = vi.fn(() => Promise.reject(new Error('chunk load failed')))
    const loader = createHighlighterLoader(importer)
    await expect(loader.load()).resolves.toBeNull()
    await expect(loader.load()).resolves.toBeNull()
    expect(loader.peek()).toBeNull()
    expect(importer).toHaveBeenCalledTimes(1)
  })
})
