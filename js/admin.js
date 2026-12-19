/* Admin dashboard (VIEW ONLY demo): Supabase Auth + read-only inquiries list. Nothing here writes, updates or deletes. Visitor content is only ever shown with textContent. */
const cfg = window.SUPABASE || {}, $ = s => document.querySelector(s);
const STATUS = ['Pending', 'In Review', 'Contacted', 'Closed'];
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
let sb, rows = [], card = '';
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
  render(); bell();
}
function bell() {
  $('#plist').replaceChildren(...(rows.length ? rows.slice(0, 6).map(r => el('li', {onclick: () => { $('#pop').hidden = true; view(r); }}, el('b', {textContent: r.name}), el('small', {textContent: r.area + ' · ' + ago(r.created_at)}))) : [el('li', {textContent: 'No inquiries yet.', style: 'cursor:default'})]));
}
function render() {
  const q = $('#q').value.toLowerCase(), a = $('#fa').value, s = $('#fs').value, asc = $('#so').value === 'old';
  const stats = [['Total', rows.length, ''], ...STATUS.map(x => [x, rows.filter(r => r.status === x).length, x])];
  $('#stats').replaceChildren(...stats.map(([l, n, k], i) => el('button', {className: card === k ? 'on' : '', style: 'animation-delay:' + i * 40 + 'ms', onclick: () => { card = card === k ? '' : k; $('#fs').value = card; render(); }}, el('b', {textContent: n}), el('span', {textContent: l}))));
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
      L('Area', td('', r.area)), L('Submitted', td('', ago(r.created_at))), L('Status', el('td', {}, el('span', {className: 'pill', textContent: r.status}))), act);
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
