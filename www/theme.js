(() => {
  const key = 'vincons.theme'
  const system = matchMedia('(prefers-color-scheme: dark)')
  let chosen
  try { chosen = localStorage.getItem(key) } catch {}
  function apply() {
    const dark = chosen ? chosen === 'dark' : system.matches
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    const toggle = document.getElementById('themeSwitch')
    if(toggle)toggle.setAttribute("aria-checked",String(dark))
    if (toggle) toggle.title = dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
  }
  apply()
  system.addListener(apply)
  document.addEventListener('DOMContentLoaded', () => {
    apply()
    document.getElementById('themeSwitch').onclick = () => {
      chosen = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
      try { localStorage.setItem(key, chosen) } catch {}
      apply()
    }
  })
})()
