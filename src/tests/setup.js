import '@testing-library/jest-dom'

// Mock localStorage for jsdom
const mockStorage = {}
global.localStorage = {
  getItem: (k) => mockStorage[k] ?? null,
  setItem: (k, v) => { mockStorage[k] = v },
  removeItem: (k) => { delete mockStorage[k] },
  clear: () => { Object.keys(mockStorage).forEach((k) => delete mockStorage[k]) },
}
