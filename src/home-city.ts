function mountListbox(trigger: HTMLButtonElement, menu: HTMLElement) {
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

export function mountHomeCityPicker(root: ParentNode = document): void {
  const triggerEl = root.querySelector('.home-city-trigger')
  const menuEl = root.querySelector('#home-city-menu')
  if (!(triggerEl instanceof HTMLButtonElement) || !(menuEl instanceof HTMLElement)) return
  mountListbox(triggerEl, menuEl)
}

export function mountHomeCountryPicker(root: ParentNode = document): void {
  const triggerEl = root.querySelector('.home-country-trigger')
  const menuEl = root.querySelector('#home-country-menu')
  if (!(triggerEl instanceof HTMLButtonElement) || !(menuEl instanceof HTMLElement)) return
  mountListbox(triggerEl, menuEl)
}

export function mountHomeMenu(root: ParentNode = document): void {
  const triggerEl = root.querySelector('.home-menu-trigger')
  const menuEl = root.querySelector('#home-menu-panel')
  if (!(triggerEl instanceof HTMLButtonElement) || !(menuEl instanceof HTMLElement)) return
  mountListbox(triggerEl, menuEl)
}
