// Video: partono quando sono visibili e si fermano fuori dallo schermo
const playVisible = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) target.play().catch(() => {});
    else target.pause();
  }
}, { rootMargin: '200px 0px' });
document.querySelectorAll('.box video').forEach(v => playVisible.observe(v));

// Slideshow: un'immagine ogni 2 secondi (1,5 fermi + 0,5 di dissolvenza)
document.querySelectorAll('.slides').forEach(box => {
  const slides = [...box.children];
  let i = 0;
  setInterval(() => {
    slides[i].classList.remove('on');
    i = (i + 1) % slides.length;
    slides[i].classList.add('on');
  }, 2000);
});

// Sfondi: col mouse si attivano al passaggio, sugli schermi touch scorrendo
const zones = [...document.querySelectorAll('.zone')];
let current = null;
function toggle(zone, on) {
  const bg = document.getElementById(zone.dataset.bg);
  bg.classList.toggle('on', on);
  const video = bg.querySelector('video');
  if (video) on ? video.play().catch(() => {}) : video.pause();
}
function activate(next) {
  if (next === current) return;
  if (current) toggle(current, false);
  if (next) toggle(next, true);
  current = next;
}
let queued = false;
let update;
const queue = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; update(); });
};
if (matchMedia('(hover: hover)').matches) {
  // Attiva la zona sotto il mouse, anche quando si scorre tenendolo fermo
  let mouse = null;
  update = () => activate(mouse && zones.find(z => {
    const r = z.getBoundingClientRect();
    return mouse.x >= r.left && mouse.x < r.right && mouse.y >= r.top && mouse.y < r.bottom;
  }) || null);
  addEventListener('mousemove', e => { mouse = { x: e.clientX, y: e.clientY }; queue(); }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { mouse = null; queue(); });
} else {
  // Attiva la zona che si trova sulla "linea di lettura". In cima alla pagina la
  // linea è sul primo progetto, che non può arrivare a metà schermo; scorrendo
  // scende fino al centro e ci resta. In fondo alla pagina, se l'ultimo progetto
  // non può salire fino al centro (tablet), la linea scende fino a lui.
  update = () => {
    const y = Math.max(0, scrollY), half = innerHeight / 2;
    const first = zones[0].offsetTop + zones[0].offsetHeight / 2;
    const start = Math.min(first, half);
    const last = zones[zones.length - 1];
    const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const end = Math.max(half, last.offsetTop + last.offsetHeight / 2 - max);
    const line = y + start + (half - start) * Math.min(1, y / half)
      + (end - half) * (1 - Math.min(1, Math.max(0, max - y) / half));
    activate(zones.find(z => line >= z.offsetTop && line < z.offsetTop + z.offsetHeight) || null);
  };
  update();
}
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);

// Immagini e video: niente menu del tasto destro né trascinamento.
// Rende il download meno facile, non impossibile. Testi e link restano normali.
for (const type of ['contextmenu', 'dragstart']) {
  document.addEventListener(type, e => {
    if (e.target instanceof Element && e.target.closest('.box, .bg')) e.preventDefault();
  });
}
