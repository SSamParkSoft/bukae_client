// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Ferrofluid from './Ferrofluid'

const ogl = vi.hoisted(() => ({
  canvas: null as HTMLCanvasElement | null,
  geometryRemove: vi.fn(),
  loseContext: vi.fn(),
  programRemove: vi.fn(),
  render: vi.fn(),
  setSize: vi.fn()
}))

vi.mock('ogl', () => ({
  Renderer: class {
    dpr = 1
    gl: Record<string, unknown>

    constructor() {
      ogl.canvas = document.createElement('canvas')
      this.gl = {
        canvas: ogl.canvas,
        clearColor: vi.fn(),
        drawingBufferHeight: 600,
        drawingBufferWidth: 800,
        getExtension: () => ({ loseContext: ogl.loseContext })
      }
    }

    render = ogl.render
    setSize = ogl.setSize
  },
  Program: class {
    remove = ogl.programRemove
  },
  Triangle: class {
    remove = ogl.geometryRemove
  },
  Mesh: class {}
}))

class ResizeObserverMock {
  disconnect = vi.fn()
  observe = vi.fn()
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverMock)
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42)
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Ferrofluid', () => {
  it('tracks pointer movement passively and releases WebGL resources on unmount', () => {
    const addEventListener = vi.spyOn(window, 'addEventListener')
    const removeEventListener = vi.spyOn(window, 'removeEventListener')
    const { container, unmount } = render(createElement(Ferrofluid, { dpr: 1 }))

    expect(container.querySelector('canvas')).toBeTruthy()
    expect(addEventListener).toHaveBeenCalledWith('pointermove', expect.any(Function), { passive: true })

    unmount()

    expect(removeEventListener).toHaveBeenCalledWith('pointermove', expect.any(Function))
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(42)
    expect(ogl.programRemove).toHaveBeenCalledOnce()
    expect(ogl.geometryRemove).toHaveBeenCalledOnce()
    expect(ogl.loseContext).toHaveBeenCalledOnce()
    expect(ogl.canvas?.isConnected).toBe(false)
  })
})
