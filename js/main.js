/* Aurel & Associates demo: nav, area picker, form validation */
const $ = (s, r = document) => r.querySelector(s);

/* sticky header + back to top */
const header = $('header'), up = $('#up');
addEventListener('scroll', () => {
  header.classList.toggle('solid', scrollY > 40);
  up.hidden = scrollY < 700;
}, {passive: true});
up.onclick = () => scrollTo({top: 0});

/* fixed inquiry button: shows after the hero, hides while the form is on screen */
const fab = $('#fab'); let atForm = false;
const fabState = () => { const show = scrollY > innerHeight * .6 && !atForm; fab.hidden = false; fab.classList.toggle('off', !show); };
new IntersectionObserver(([e]) => { atForm = e.isIntersecting; fabState(); }).observe($('#contact'));
addEventListener('scroll', fabState, {passive: true}); fabState();

/* mobile menu */
const burger = $('#burger'), links = $('#links');
burger.onclick = () => {
  const open = links.classList.toggle('open');
  burger.setAttribute('aria-expanded', open);
  burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
};
links.onclick = e => { if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', false); } };

/* "Ask about this area" fills the form */
document.querySelectorAll('.ask').forEach(b => b.onclick = () => {
  $('#area').value = b.dataset.area;
  $('#contact').scrollIntoView({behavior: 'smooth'});
  setTimeout(() => $('#form [name=name]').focus({preventScroll: true}), 600);
});

/* optional image attachments */
const fin = $('#files'), flist = $('#flist'), ferr = $('#ferr');
const TYPES = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'};
let picked = [];
function showFiles(msgs = []) {
  ferr.textContent = msgs.join(' ');
  flist.replaceChildren(...picked.map((f, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    li.append(f.name + ' (' + (f.size / 1048576).toFixed(1) + ' MB)');
    b.type = 'button'; b.textContent = 'Remove'; b.setAttribute('aria-label', 'Remove ' + f.name);
    b.onclick = () => { picked.splice(i, 1); showFiles(); };
    li.append(b); return li;
  }));
}
fin.onchange = () => {
  const msgs = [], ok = [...fin.files].filter(f => {
    if (!TYPES[f.type]) { msgs.push(f.name + ' is not a JPG, PNG or WebP image.'); return false; }
    if (f.size > 5 * 1048576) { msgs.push(f.name + ' is larger than 5 MB.'); return false; }
    return true;
  });
  if (picked.length + ok.length > 3) msgs.push('Only 3 images can be attached.');
  picked = [...picked, ...ok].slice(0, 3); fin.value = ''; showFiles(msgs);
};

/* validation */
const phoneOk = v => { const p = v.replace(/[\s()-]/g, ''); return /^(\+63|0)9\d{9}$/.test(p) || /^(\+63|0)[2-8]\d{7,8}$/.test(p); };
const rules = {
  name:    v => v.trim().length >= 2 || 'Enter your full name.',
  email:   v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'Enter a valid email, like name@example.com.',
  phone:   v => phoneOk(v) || 'Enter a Philippine number, like 0917 123 4567 or +63 917 123 4567.',
  area:    v => !!v || 'Choose a practice area.',
  subject: v => v.trim().length >= 3 || 'Enter a short subject.',
  concern: v => v.trim().length >= 20 || 'Describe your concern in at least 20 characters.'
};
const cfg = window.SUPABASE || {}, live = !!(cfg.url && cfg.anonKey);
const form = $('#form'), status = $('#status'), send = $('#send');
function check(el) {
  const rule = rules[el.name]; if (!rule) return true;
  const res = rule(el.value), box = el.closest('label');
  box.querySelector('.err')?.remove();
  el.removeAttribute('aria-invalid');
  if (res !== true) {
    el.setAttribute('aria-invalid', 'true');
    box.insertAdjacentHTML('beforeend', `<span class="err" role="alert">${res}</span>`);
    return false;
  }
  return true;
}
form.addEventListener('focusout', e => { if (e.target.name in rules) check(e.target); });
form.addEventListener('submit', async e => {
  e.preventDefault();
  status.className = ''; status.textContent = '';
  const bad = [...form.elements].filter(el => el.name in rules).filter(el => !check(el));
  if (bad.length) { bad[0].focus(); return; }
  send.disabled = true; send.textContent = 'Sending…';
  const d = Object.fromEntries(new FormData(form));
  try {
    if (live) {
      const id = crypto.randomUUID(), paths = [];
      for (const f of picked) {
        const path = id + '/' + crypto.randomUUID() + '.' + TYPES[f.type];
        const up = await fetch(cfg.url + '/storage/v1/object/inquiry-files/' + path, {method: 'POST', headers: {apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey, 'Content-Type': f.type}, body: f});
        if (!up.ok) throw new Error('upload ' + up.status);
        paths.push(path);
      }
      const r = await fetch(cfg.url + '/rest/v1/inquiries', {
        method: 'POST',
        headers: {apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal'},
        body: JSON.stringify({id, attachments: paths, name: d.name, email: d.email, phone: d.phone, area: d.area, subject: d.subject, concern: d.concern, preferred_date: d.date || null, contact_method: d.via, ...(d.attorney ? {preferred_attorney: d.attorney} : {})})
      });
      if (!r.ok) throw new Error(r.status);
    } else await new Promise(r => setTimeout(r, 900));
    form.reset(); picked = []; showFiles();
    status.className = 'ok';
    status.textContent = live ? 'Inquiry received. We will reply within two business days. Sending it does not create an attorney-client relationship.'
      : 'Inquiry checked. Demo mode: nothing was sent, saved or uploaded. Add your Supabase keys in js/config.js to store inquiries.';
  } catch {
    status.className = 'bad';
    status.textContent = 'Something went wrong. Try again in a moment.';
  } finally { send.disabled = false; send.textContent = 'Send inquiry'; }
});

/* attorney profiles */
const ATTY = [
  {n: 'Atty. Ramon A. Dela Cruz', r: 'Managing partner', y: 18, a: ['Corporate and business law', 'Civil litigation'], b: 'Leads the firm’s business and courtroom work. Known for explaining each stage of a case before it begins.'},
  {n: 'Atty. Liza Marie Santiago', r: 'Senior associate', y: 11, a: ['Family and divorce law', 'Real estate law'], b: 'Guides families and property owners through sensitive matters and document-heavy transactions.'},
  {n: 'Atty. Joaquin P. Villanueva', r: 'Associate attorney', y: 6, a: ['Labor and employment law', 'Criminal defense'], b: 'Represents employees, employers and individuals who need clear guidance on their rights and options.'}
];
const dlg = $('#atty');
document.querySelectorAll('[data-atty]').forEach(b => b.onclick = () => {
  const p = ATTY[b.dataset.atty];
  dlg.replaceChildren();
  const add = (t, txt, cls) => { const e = document.createElement(t); e.textContent = txt; if (cls) e.className = cls; dlg.append(e); };
  add('h3', p.n); add('p', p.r + ' · ' + p.y + ' years of practice'); add('p', p.b); add('p', 'Practice areas: ' + p.a.join(', '));
  add('p', 'Fictional profile for demonstration.', 'note');
  const acts = document.createElement('div'); acts.className = 'acts';
  const go = document.createElement('button'); go.className = 'btn gold'; go.textContent = 'Request a consultation';
  go.onclick = () => { dlg.close(); $('#area').value = p.a[0]; $('#attorney').value = p.n; $('#contact').scrollIntoView({behavior: 'smooth'}); };
  const x = document.createElement('button'); x.className = 'btn line'; x.textContent = 'Close'; x.onclick = () => dlg.close();
  acts.append(go, x); dlg.append(acts); dlg.showModal();
});
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* insights search + category filter */
const arts = [...document.querySelectorAll('.ins details')], sq = $('#sq'), catBox = $('#cats');
let cat = 'All';
['All', ...new Set(arts.map(a => a.dataset.cat))].forEach(c => {
  const b = document.createElement('button'); b.textContent = c; b.setAttribute('aria-pressed', c === 'All');
  b.onclick = () => { cat = c; catBox.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); filter(); };
  catBox.append(b);
});
function filter() {
  const q = sq.value.trim().toLowerCase(); let n = 0;
  arts.forEach(a => { const ok = (cat === 'All' || a.dataset.cat === cat) && a.textContent.toLowerCase().includes(q); a.hidden = !ok; n += ok; });
  $('#none').hidden = n > 0;
}
sq.oninput = filter;

/* practice areas: carousel, drag, reveal, details dialog */
const trk = $('#ptrack'), dots = $('#pdots'), prev = $('#pprev'), next = $('#pnext');
const cards = [...trk.children], adlg = $('#area-dlg');
const step = () => cards[1].offsetLeft - cards[0].offsetLeft;
const pages = () => Math.max(1, Math.round((trk.scrollWidth - trk.clientWidth) / step()) + 1);
const page = () => Math.min(pages() - 1, Math.round(trk.scrollLeft / step()));
function drawDots() {
  const n = pages();
  dots.replaceChildren(...Array.from({length: n}, (_, i) => {
    const b = document.createElement('button'); b.type = 'button';
    b.setAttribute('aria-label', `Show practice areas, page ${i + 1} of ${n}`);
    b.onclick = () => trk.scrollTo({left: i * step(), behavior: 'smooth'});
    return b;
  }));
  sync();
}
function sync() {
  const i = page();
  [...dots.children].forEach((d, n) => n === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
  const end = trk.scrollLeft + trk.clientWidth >= trk.scrollWidth - 4;
  prev.disabled = trk.scrollLeft < 4; next.disabled = end;
  trk.classList.toggle('more-r', !end);
}
prev.onclick = () => trk.scrollBy({left: -step(), behavior: 'smooth'});
next.onclick = () => trk.scrollBy({left: step(), behavior: 'smooth'});
trk.addEventListener('scroll', sync, {passive: true}); addEventListener('resize', drawDots); drawDots();
trk.addEventListener('keydown', e => {
  if (e.target !== trk) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); }
});

/* mouse drag (touch and keyboard already scroll natively; the arrow buttons are the single-pointer alternative) */
let dragX = 0, dragLeft = 0, dragging = false, moved = false;
trk.addEventListener('dragstart', e => e.preventDefault());
trk.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  dragging = true; moved = false; dragX = e.clientX; dragLeft = trk.scrollLeft;
});
addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - dragX;
  if (!moved && Math.abs(dx) > 6) { moved = true; trk.classList.add('drag'); }
  if (moved) trk.scrollLeft = dragLeft - dx;
});
addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  if (moved) {
    const to = Math.round(trk.scrollLeft / step()) * step();
    trk.classList.remove('drag'); trk.scrollTo({left: to, behavior: 'smooth'});
    setTimeout(() => { moved = false; }, 0);
  }
});

/* reveal once, 70ms apart for cards that arrive together */
const heads = [...document.querySelectorAll('.practice [data-r]')];
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(entries => {
    entries.filter(e => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty('--d', Math.min(i, 4) * 70 + 'ms');
      e.target.classList.add('in'); io.unobserve(e.target);
      setTimeout(() => e.target.style.removeProperty('--d'), 1200);
    });
  }, {threshold: .15});
  [...heads, ...cards].forEach(el => io.observe(el));
} else [...heads, ...cards].forEach(el => el.classList.add('in'));

/* details dialog: opens from the whole card or its Read more button */
function openArea(card) {
  const t = card.dataset.area;
  adlg.replaceChildren();
  const pic = card.querySelector('.pimg img').cloneNode(); pic.alt = '';
  const body = document.createElement('div'); body.className = 'dbody';
  const h = document.createElement('h3'); h.textContent = t;
  const p = document.createElement('p'); p.textContent = card.querySelector('.pbody p').textContent;
  const ul = card.querySelector('.matters').cloneNode(true); ul.hidden = false; ul.className = '';
  const acts = document.createElement('div'); acts.className = 'acts';
  const go = document.createElement('button'); go.className = 'btn gold'; go.textContent = 'Ask about this area';
  go.onclick = () => { adlg.close(); $('#area').value = t; $('#contact').scrollIntoView({behavior: 'smooth'}); setTimeout(() => $('#form [name=name]').focus({preventScroll: true}), 600); };
  const x = document.createElement('button'); x.className = 'btn line'; x.textContent = 'Close'; x.onclick = () => adlg.close();
  acts.append(go, x); body.append(h, p, ul, acts); adlg.append(pic, body); adlg.showModal();
}
cards.forEach(card => card.addEventListener('click', () => { if (!moved) openArea(card); }));
adlg.addEventListener('click', e => { if (e.target === adlg) adlg.close(); });

/* testimonials: auto-fading carousel (pauses on hover/keyboard focus, has a pause button, off by default if reduced motion is set) */
const qbox = $('#qslider');
if (qbox) {
  const stage = $('#qstage'), slides = [...stage.children], ctl = $('#qctl');
  const MS = 7000, reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let cur = 0, timer, userPaused = reduce.matches, hover = false, focused = false;
  qbox.style.setProperty('--qt', MS + 'ms');
  const mk = (cls, label, svg) => { const b = document.createElement('button'); b.type = 'button'; if (cls) b.className = cls; b.setAttribute('aria-label', label); if (svg) b.innerHTML = svg; return b; };
  const arrow = d => `<svg viewBox="0 0 20 12" width="20" height="12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
  const prevB = mk('', 'Previous testimonial', arrow('M19 6H1M6 1 1 6l5 5'));
  const nextB = mk('', 'Next testimonial', arrow('M1 6h18M14 1l5 5-5 5'));
  const pauseB = mk('', '');
  const dotBox = document.createElement('div'); dotBox.className = 'qdots';
  const dots = slides.map((_, i) => { const b = mk('', `Show testimonial ${i + 1} of ${slides.length}`); b.onclick = () => show(i); dotBox.append(b); return b; });
  ctl.append(prevB, dotBox, nextB, pauseB);
  const ICON = {
    pause: '<svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><path d="M4 2v10M10 2v10" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
    play: '<svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z" fill="currentColor"/></svg>'
  };
  const running = () => !userPaused && !hover && !focused && !document.hidden;
  function loop() {
    clearTimeout(timer);
    qbox.classList.remove('playing'); void qbox.offsetWidth;   /* restart the dot fill in step with the timer */
    const go = running();
    qbox.classList.toggle('playing', go);
    stage.setAttribute('aria-live', userPaused ? 'polite' : 'off');
    const s = userPaused ? 'play' : 'pause';
    if (pauseB.dataset.s !== s) {   /* only touch the DOM when the state changes, so a click is never swallowed by a re-render */
      pauseB.dataset.s = s; pauseB.innerHTML = ICON[s];
      pauseB.setAttribute('aria-label', userPaused ? 'Start automatic rotation' : 'Pause automatic rotation');
    }
    if (go) timer = setTimeout(() => show(cur + 1), MS);
  }
  function show(i) {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, n) => s.classList.toggle('on', n === cur));
    dots.forEach((d, n) => n === cur ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
    loop();
  }
  prevB.onclick = () => show(cur - 1);
  nextB.onclick = () => show(cur + 1);
  pauseB.onclick = () => { userPaused = !userPaused; loop(); };
  qbox.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; loop(); } });
  qbox.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; loop(); } });
  qbox.addEventListener('focusin', e => { focused = e.target.matches(':focus-visible'); loop(); });
  qbox.addEventListener('focusout', () => { focused = false; loop(); });
  document.addEventListener('visibilitychange', loop);
  /* swipe on touch screens */
  let sx = null;
  stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') sx = e.clientX; });
  stage.addEventListener('pointerup', e => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => { sx = null; });
  show(0);
}


/* demo / privacy notice */
const pdlg = $('#privacy'), nb = $('#notice');
document.querySelectorAll('[data-privacy]').forEach(b => b.onclick = () => pdlg.showModal());
$('#priv-ok').onclick = () => pdlg.close();
pdlg.addEventListener('click', e => { if (e.target === pdlg) pdlg.close(); });
let seen = false;
try { seen = localStorage.getItem('aurel-notice') === '1'; } catch (e) {}
const nbSize = () => document.body.style.setProperty('--nbh', nb.offsetHeight + 'px');
if (!seen) { nb.hidden = false; document.body.classList.add('has-notice'); nbSize(); addEventListener('resize', nbSize); }
$('#notice-ok').onclick = () => {
  nb.hidden = true; document.body.classList.remove('has-notice');
  try { localStorage.setItem('aurel-notice', '1'); } catch (e) {}
};
