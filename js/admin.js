/* Admin dashboard (VIEW ONLY demo): Supabase Auth + read-only inquiries list. Nothing here writes, updates or deletes. Visitor content is only ever shown with textContent. */
const cfg = window.SUPABASE || {}, $ = s => document.querySelector(s);
const STATUS = ['Pending', 'In Review', 'Contacted', 'Closed'];
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
let sb, rows = [], card = '', statsSig = '', dashSig = '';
const REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const countUp = (n, to) => { if (REDUCE || !to) { n.textContent = to; return; } const t0 = performance.now(); const f = t => { const p = Math.min(1, (t - t0) / 1100); n.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
const ago = d => { const m = Math.round((Date.now() - new Date(d)) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : new Date(d).toLocaleDateString('en-PH', {month: 'short', day: 'numeric'}); };
const toast = (t, bad) => { const n = el('div', {className: 'toast' + (bad ? ' bad' : ''), textContent: t}); $('#toasts').append(n); setTimeout(() => n.remove(), 4200); };

if (!cfg.url || !cfg.anonKey) $('#setup').hidden = false;
else { sb = supabase.createClient(cfg.url, cfg.anonKey); start(); }

async function start() {
  const {data} = await sb.auth.getSession();
  data.session ? load() : $('#login').hidden = false;
}
$('#fill').onclick = () => { const f = $('#login'); f.email.value = 'admin@gmail.com'; f.password.value = 'adminpass'; };
$('#eye').onclick = e => { const i = $('#login').password, s = i.type === 'password'; i.type = s ? 'text' : 'password'; e.target.textContent = s ? 'Hide' : 'Show'; };
$('#login').onsubmit = async e => {
  e.preventDefault(); $('#lerr').textContent = ''; $('#go').disabled = true; $('#go').textContent = 'Signing in…';
  const f = new FormData(e.target);
  const {error} = await sb.auth.signInWithPassword({email: f.get('email'), password: f.get('password')});
  $('#go').disabled = false; $('#go').textContent = 'Sign in';
  if (error) $('#lerr').textContent = error.message; else load();
};
$('#out').onclick = async () => { await sb.auth.signOut(); location.reload(); };

async function load() {
  const {data: me, error: ae} = await sb.from('admins').select('user_id');
  if (ae) return deny('Could not check access: ' + ae.message);
  let ok = me && me.length;
  if (!ok) { const {data: vw} = await sb.from('viewers').select('user_id'); ok = vw && vw.length; }
  if (!ok) return deny('Signed in, but this account does not have access to the dashboard.');
  $('#login').hidden = true; $('#app').hidden = false;
  skeleton(); await fetchRows(true);
}
async function deny(m) { await sb.auth.signOut(); $('#app').hidden = true; $('#login').hidden = false; $('#lerr').textContent = m; }
function skeleton() { $('#rows').replaceChildren(...[1, 2, 3, 4].map(() => el('tr', {className: 'skel'}, el('td', {colSpan: 5})))); }

async function fetchRows(initial) {
  const {data, error} = await sb.from('inquiries').select('*').order('created_at', {ascending: false});
  if (error) { if (initial) return deny('Could not load inquiries: ' + error.message); return; }
  rows = data; build();
}
function build() {
  const areas = [...new Set(rows.map(r => r.area))], fa = $('#fa').value, fs = $('#fs').value;
  $('#fa').replaceChildren(new Option('All practice areas', ''), ...areas.map(a => new Option(a, a, false, a === fa)));
  $('#fs').replaceChildren(new Option('All statuses', ''), ...STATUS.map(s => new Option(s, s, false, s === fs)));
  render(); bell(); dash();
}
function bell() {
  $('#plist').replaceChildren(...(rows.length ? rows.slice(0, 6).map(r => el('li', {onclick: () => { $('#pop').hidden = true; view(r); }}, el('b', {textContent: r.name}), el('small', {textContent: r.area + ' · ' + ago(r.created_at)}))) : [el('li', {textContent: 'No inquiries yet.', style: 'cursor:default'})]));
}

/* ---- summary panels: status donut, 14-day volume, practice areas, this week, contact preference. Client text only via textContent. ---- */
const DC = {'Pending': '#b7791f', 'In Review': '#2b6cb0', 'Contacted': '#6b46c1', 'Closed': '#2f7d57'};
const panel = (cls, title, ...k) => el('article', {className: 'pn ' + cls}, el('h2', {textContent: title}), ...k);
function dash() {
  const key = JSON.stringify(rows.map(r => [r.id, r.status, r.created_at, r.area, r.contact_method]));
  if (key === dashSig) return; dashSig = key;
  const now = Date.now(), DAY = 864e5, total = rows.length, box = $('#dash');
  if (!total) { box.replaceChildren(); return; }
  // status donut
  const R = 54, C = 2 * Math.PI * R; let off = 0;
  const arcs = STATUS.map((s, i) => { const n = rows.filter(r => r.status === s).length, len = n / total * C;
    const c = len ? `<circle class="seg" cx="70" cy="70" r="54" stroke="${DC[s]}" style="stroke-dasharray:${len.toFixed(2)} ${(C - len).toFixed(2)};stroke-dashoffset:${(-off).toFixed(2)};animation-delay:${(.15 + i * .2).toFixed(2)}s"></circle>` : ''; off += len; return c; }).join('');
  const dn = el('div', {className: 'dn'}); dn.innerHTML = `<svg viewBox="0 0 140 140" role="img" aria-label="Inquiries by status"><circle class="trk0" cx="70" cy="70" r="54"></circle><g transform="rotate(-90 70 70)">${arcs}</g></svg>`;
  const mid = el('div', {className: 'mid'}), mb = el('b', {textContent: 0}); mb.dataset.n = total; mid.append(mb, el('span', {textContent: 'inquiries'})); dn.append(mid);
  const lg = el('ul', {className: 'lg'}, ...STATUS.map(s => { const n = rows.filter(r => r.status === s).length, i = el('i', {className: 'dot'}); i.style.background = DC[s];
    return el('li', {}, i, el('span', {textContent: s}), el('b', {textContent: n}), el('em', {textContent: Math.round(n / total * 100) + '%'})); }));
  // last 14 days
  const days = [...Array(14)].map((_, i) => { const d = new Date(now - (13 - i) * DAY); d.setHours(0, 0, 0, 0); return d; });
  const cnt = days.map(d => rows.filter(r => { const t = new Date(r.created_at).getTime(); return t >= d.getTime() && t < d.getTime() + DAY; }).length), mx = Math.max(1, ...cnt);
  const bars = el('div', {className: 'bars'}, ...days.map((d, i) => { const b = el('div', {className: 'bar'}), f = el('i', {}); f.style.height = (cnt[i] / mx * 100) + '%'; f.style.animationDelay = (.2 + i * .05) + 's';
    b.title = d.toLocaleDateString('en-PH', {month: 'short', day: 'numeric'}) + ': ' + cnt[i] + ' inquir' + (cnt[i] === 1 ? 'y' : 'ies');
    b.append(el('em', {textContent: cnt[i] || ''}), f, el('span', {textContent: d.getDate()})); return b; }));
  // practice areas
  const byArea = {}; rows.forEach(r => byArea[r.area] = (byArea[r.area] || 0) + 1);
  const areas = Object.entries(byArea).sort((a, b) => b[1] - a[1]), amx = areas[0][1];
  const al = el('ul', {className: 'ab'}, ...areas.map(([a, n], i) => { const f = el('i', {className: 'fill'}); f.style.width = (n / amx * 100) + '%'; f.style.animationDelay = (.2 + i * .1) + 's';
    return el('li', {}, el('div', {className: 'ml'}, el('span', {textContent: a}), el('b', {textContent: n})), el('div', {className: 'trk'}, f)); }));
  // this week
  const wk = rows.filter(r => now - new Date(r.created_at) < 7 * DAY).length, pw = rows.filter(r => { const a = now - new Date(r.created_at); return a >= 7 * DAY && a < 14 * DAY; }).length, dl = wk - pw;
  const pend = rows.filter(r => r.status === 'Pending'), old = pend.length ? Math.floor(Math.max(...pend.map(r => now - new Date(r.created_at))) / DAY) : 0;
  const wb = el('b', {textContent: 0}); wb.dataset.n = wk;
  const wkp = el('div', {className: 'wk'}, el('p', {className: 'big'}, wb, el('span', {textContent: 'new this week'})),
    el('p', {className: 'dl ' + (dl > 0 ? 'up' : dl < 0 ? 'dn2' : ''), textContent: dl === 0 ? 'Same as last week' : (dl > 0 ? '▲ ' : '▼ ') + Math.abs(dl) + (dl > 0 ? ' more' : ' fewer') + ' than last week'}),
    el('p', {className: 'wait', textContent: pend.length ? pend.length + ' awaiting a first response · oldest ' + (old < 1 ? 'today' : old + (old === 1 ? ' day' : ' days') + ' ago') : 'Every inquiry has been picked up.'}));
  // contact preference
  const byM = {}; rows.forEach(r => { const m = r.contact_method || 'No preference'; byM[m] = (byM[m] || 0) + 1; });
  const ms = Object.entries(byM).sort((a, b) => b[1] - a[1]), mc = ['#101C2C', '#B69A64', '#7c8aa0', '#d8cdb0', '#a4312f'];
  const seg = el('div', {className: 'seg2'}, ...ms.map(([m, n], i) => { const s = el('i', {}); s.style.flex = n; s.style.background = mc[i % mc.length]; s.style.animationDelay = (.2 + i * .12) + 's'; s.title = m + ': ' + n; return s; }));
  const ml = el('ul', {className: 'lg lg2'}, ...ms.map(([m, n], i) => { const d = el('i', {className: 'dot'}); d.style.background = mc[i % mc.length]; return el('li', {}, d, el('span', {textContent: m}), el('b', {textContent: n})); }));
  box.replaceChildren(panel('p-st', 'By status', dn, lg), panel('p-vol', 'Inquiries, last 14 days', bars), panel('p-ar', 'By practice area', al), panel('p-wk', 'This week', wkp, el('h3', {textContent: 'Preferred contact'}), seg, ml));
  box.querySelectorAll('b[data-n]').forEach(b => countUp(b, +b.dataset.n));
}
function render() {
  const q = $('#q').value.toLowerCase(), a = $('#fa').value, s = $('#fs').value, asc = $('#so').value === 'old';
  const stats = [['Total', rows.length, ''], ...STATUS.map(x => [x, rows.filter(r => r.status === x).length, x])];
  const sg = JSON.stringify(stats.map(s => s[1])), fresh = sg !== statsSig; statsSig = sg;
  $('#stats').className = 'cards' + (fresh ? ' fresh' : '');
  $('#stats').replaceChildren(...stats.map(([l, n, k], i) => { const b = el('b', {textContent: fresh ? 0 : n}); b.dataset.n = n;
    return el('button', {className: (card === k ? 'on ' : '') + 'k-' + (k || 'all').replace(' ', '-'), style: '--i:' + i, onclick: () => { card = card === k ? '' : k; $('#fs').value = card; render(); }}, b, el('span', {textContent: l})); }));
  if (fresh) $('#stats').querySelectorAll('b').forEach(b => countUp(b, +b.dataset.n));
  const list = rows.filter(r => (!a || r.area === a) && (!(s || card) || r.status === (s || card)) && (!q || [r.name, r.email, r.subject, r.id].join(' ').toLowerCase().includes(q)));
  if (asc) list.reverse();
  $('#sub').textContent = 'Showing ' + list.length + ' of ' + rows.length + ' · view only';
  const tb = $('#rows'); tb.replaceChildren();
  if (!list.length) { tb.append(el('tr', {style: 'cursor:default'}, el('td', {colSpan: 5, className: 'empty', textContent: rows.length ? 'No inquiries match your filters.' : 'No inquiries yet.'}))); return; }
  list.forEach((r, i) => {
    const td = (l, ...k) => el('td', {}, ...k), L = (l, n) => (n.dataset.l = l, n);
    const act = el('td', {className: 'acts'}, el('button', {textContent: 'View', onclick: e => { e.stopPropagation(); view(r); }}));
    const tr = el('tr', {style: 'animation-delay:' + Math.min(i, 12) * 30 + 'ms', onclick: () => view(r)},
      L('', el('td', {className: 'c1'}, el('span', {className: 'nm'}, el('span', {textContent: r.name}), el('small', {textContent: r.email + ' · ' + r.phone})))),
      L('Area', td('', r.area)), L('Submitted', td('', ago(r.created_at))), L('Status', el('td', {}, el('span', {className: 'pill s-' + r.status.replace(' ', '-'), textContent: r.status}))), act);
    tb.append(tr);
  });
}
['q', 'fa', 'fs', 'so'].forEach(id => $('#' + id).addEventListener('input', () => { if (id === 'fs') card = ''; render(); }));
$('#refresh').onclick = async () => { await fetchRows(); toast('Up to date.'); };
$('#bell').onclick = e => { e.stopPropagation(); const p = $('#pop'); p.hidden = !p.hidden; $('#bell').setAttribute('aria-expanded', !p.hidden); };
document.addEventListener('click', e => { if (!e.target.closest('.bellwrap')) $('#pop').hidden = true; });

async function view(r) {
  const d = $('#det'), dl = el('dl');
  [['Name', r.name], ['Email', r.email], ['Phone', r.phone], ['Practice area', r.area], ['Preferred attorney', r.preferred_attorney || 'No preference'], ['Subject', r.subject], ['Concern', r.concern], ['Preferred date', r.preferred_date || 'None'], ['Contact by', r.contact_method], ['Status', r.status], ['Submitted', new Date(r.created_at).toLocaleString('en-PH')]]
    .forEach(([k, v]) => dl.append(el('dt', {textContent: k}), el('dd', {textContent: v})));
  d.replaceChildren(el('div', {className: 'dp'}, el('h2', {textContent: 'Inquiry ' + r.id.slice(0, 8)}),
    dl, el('div', {className: 'row'}, el('button', {className: 'ghost', textContent: 'Close', onclick: () => d.close()}))));
  d.showModal();
  if (r.attachments && r.attachments.length) {
    const {data} = await sb.storage.from('inquiry-files').createSignedUrls(r.attachments, 300);
    const box = el('div', {className: 'thumbs'});
    (data || []).forEach(x => x.signedUrl && box.append(el('a', {href: x.signedUrl, target: '_blank', rel: 'noopener'}, el('img', {src: x.signedUrl, alt: 'Attachment from client'}))));
    dl.append(el('dt', {textContent: 'Attachments'}), box);
  }
}
$('#det').addEventListener('click', e => { if (e.target.id === 'det') e.target.close(); });
