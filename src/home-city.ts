export function mountHomeCityPicker(root: ParentNode = document): void {
  const triggerEl = root.querySelector('.home-city-trigger')
  const menuEl = root.querySelector('#home-city-menu')
  if (!(triggerEl instanceof HTMLButtonElement) || !(menuEl instanceof HTMLElement)) return
  const trigger = triggerEl
  const menu = menuEl

  function close() {
    trigger.setAttribute('aria-expanded', 'false')
    menu.hidden = true
  }

  trigger.addEventListener('click', () => {
    const open = trigger.getAttribute('aria-expanded') !== 'true'
    trigger.setAttribute('aria-expanded', String(open))
    menu.hidden = !open
  })

  document.addEventListener('mousedown', (event) => {
    const target = event.target as Node
    if (!trigger.contains(target) && !menu.contains(target)) close()
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close()
  })
}
