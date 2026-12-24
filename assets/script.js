// Video: partono quando sono visibili e si fermano fuori dallo schermo
const playVisible = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) target.play().catch(() => {});
    else target.pause();
  }
});
document.querySelectorAll('.box video').forEach(v => playVisible.observe(v));

// Precaricamento: quando il primo video è partito, si preparano gli sfondi e
// l'inizio dei video a meno di una schermata di distanza, senza rubare banda
function prepare(el) {
  if (el.tagName === 'VIDEO') el.preload = 'metadata';
}
const preloadNear = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    prepare(target.dataset.bg ? document.getElementById(target.dataset.bg).firstElementChild : target);
    preloadNear.unobserve(target);
  }
}, { rootMargin: '100% 0px' });
let preloading = false;
function startPreload() {
  if (preloading) return;
  preloading = true;
  document.querySelectorAll('.box video, .zone').forEach(el => preloadNear.observe(el));
}
document.addEventListener('playing', startPreload, { capture: true, once: true });
addEventListener('scroll', startPreload, { passive: true, once: true }); // anche se i video non possono partire da soli

// YouTube: il player si carica solo dopo il clic sull'anteprima, che vale come
// consenso. Prima del clic il sito non contatta Google.
document.querySelectorAll('.yt').forEach(button => {
  button.addEventListener('click', () => {
    const player = document.createElement('iframe');
    player.title = button.dataset.title;
    player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.src = button.dataset.src;
    button.replaceWith(player);
    player.focus();
  });
});

// Privacy Policy: si chiude con Close, con Esc o cliccando fuori dal rettangolo
const privacy = document.getElementById('privacy');
document.getElementById('t-privacy').addEventListener('click', () => { privacy.showModal(); privacy.scrollTop = 0; });
privacy.querySelector('.close').addEventListener('click', () => privacy.close());
privacy.addEventListener('click', e => {
  const r = privacy.getBoundingClientRect();
  if (e.target === privacy && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) privacy.close();
});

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

// Sfondi su computer: lo stesso video è affiancato due volte, così viene ingrandito
// la metà. Il secondo parte quando il primo è arrivato a TWIN_DELAY secondi.
const TWIN_DELAY = 1;
const wide = matchMedia('(min-width: 1024px)');
function playBg(bg) {
  const [first, twin] = bg.children;
  first.play().catch(() => {});
  if (twin && wide.matches && (twin.currentTime > 0 || first.currentTime >= TWIN_DELAY)) twin.play().catch(() => {});
}
function pauseBg(bg) {
  for (const video of bg.children) video.pause();
}
function addTwins() {
  for (const bg of document.querySelectorAll('.bg')) {
    if (wide.matches && bg.children.length === 1) {
      const first = bg.firstElementChild;
      const twin = first.cloneNode(true);
      twin.muted = true;
      twin.preload = 'none';
      bg.append(twin);
      first.addEventListener('timeupdate', () => {
        if (twin.paused && !first.paused) playBg(bg);
      });
    }
    if (!wide.matches && bg.children[1]) bg.children[1].pause();
  }
}
addTwins();
wide.addEventListener('change', addTwins);

// Sfondi: col mouse si attivano al passaggio, sugli schermi touch scorrendo
const zones = [...document.querySelectorAll('.zone')];
let current = null;
function toggle(zone, on) {
  const bg = document.getElementById(zone.dataset.bg);
  if (on) prepare(bg.firstElementChild); // se non era ancora stato precaricato
  bg.classList.toggle('on', on);
  on ? playBg(bg) : pauseBg(bg);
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
  // mouseover serve per il player YouTube, che non trasmette i movimenti del mouse
  for (const type of ['mousemove', 'mouseover']) {
    addEventListener(type, e => { mouse = { x: e.clientX, y: e.clientY }; queue(); }, { passive: true });
  }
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
