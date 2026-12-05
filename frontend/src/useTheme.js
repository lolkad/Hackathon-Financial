// Theme: "system" (no data-theme attribute, follows prefers-color-scheme), "light" or "dark".
// The override is stored in localStorage and applied before first paint by the inline script in index.html.

const KEY = 'theme'

export function applySavedTheme() {
  const saved = localStorage.getItem(KEY)
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved
}

export function setTheme(mode) {
  const root = document.documentElement
  if (mode === 'system') {
    delete root.dataset.theme
    localStorage.removeItem(KEY)
  } else {
    root.dataset.theme = mode
    localStorage.setItem(KEY, mode)
  }
}

// Flip between light and dark from whatever is showing now.
export function toggleTheme() {
  const root = document.documentElement
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  setTheme(dark ? 'light' : 'dark')
}
