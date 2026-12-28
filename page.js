// The shelf: the project you point at opens wide. On a phone, the first tap opens it wide and the second one visits it.
const shelf = [...document.querySelectorAll('.shelf li')];
const widen = (item) => shelf.forEach((li) => li.classList.toggle('on', li === item));
for (const li of shelf) {
  const link = li.firstElementChild;
  let wasOpen = true;
  li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') widen(li); });
  link.addEventListener('pointerdown', () => { wasOpen = li.classList.contains('on'); });
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) widen(li); });
  link.addEventListener('click', (e) => { if (!wasOpen) { e.preventDefault(); widen(li); } wasOpen = true; });
}

// The paths: press a step to see how long it takes, what it costs and where to start.
for (const path of document.querySelectorAll('.path')) {
  const box = path.querySelector('.open'), steps = [...path.querySelectorAll('button')];
  steps.forEach((step) => step.addEventListener('click', () => {
    const open = step.getAttribute('aria-expanded') === 'false';
    steps.forEach((s) => s.setAttribute('aria-expanded', s === step && open));
    box.hidden = !open;
    if (!open) return;
    const name = document.createElement('b'), time = document.createElement('span'), link = document.createElement('a');
    name.textContent = step.textContent;
    time.textContent = step.dataset.time;
    link.textContent = 'Start this step';
    link.href = step.dataset.link;
    box.replaceChildren(name, time, link);
  }));
}
