/* Admin dashboard: Supabase Auth + inquiries. Visitor content is only ever shown with textContent. */
const cfg = window.SUPABASE || {}, $ = s => document.querySelector(s);
const STATUS = ['Pending', 'In Review', 'Contacted', 'Closed'];
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
let sb, rows = [], card = '', first = true, local = new Set(JSON.parse(localStorage.getItem('aurelRead') || '[]')), dbRead = true, readOnly = false;
const isRead = r => dbRead ? r.is_read === true : local.has(r.id);
const unread = () => rows.filter(r => !isRead(r));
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
  if (ae) return deny('Could not check admin access: ' + ae.message + ' (run supabase/schema.sql).');
  if (!me || !me.length) {
    const {data: vw} = await sb.from('viewers').select('user_id');
    if (!vw || !vw.length) return deny('Signed in, but this account is not in the admins table yet.');
    readOnly = true; dbRead = false; $('#ro').hidden = false;
  }
  $('#login').hidden = true; $('#app').hidden = false;
  if (first) { skeleton(); await fetchRows(true); first = false; if (!readOnly) sb.channel('inq').on('postgres_changes', {event: '*', schema: 'public', table: 'inquiries'}, () => fetchRows()).subscribe(); if (!readOnly) setInterval(fetchRows, 30000); }
}
async function deny(m) { await sb.auth.signOut(); $('#app').hidden = true; $('#login').hidden = false; $('#lerr').textContent = m; }
function skeleton() { $('#rows').replaceChildren(...[1, 2, 3, 4].map(() => el('tr', {className: 'skel'}, el('td', {colSpan: 5})))); }

async function fetchRows(initial) {
  const {data, error} = await sb.from('inquiries').select('*').order('created_at', {ascending: false});
  if (error) { if (initial) return deny('Could not load inquiries: ' + error.message); return; }
  if (!readOnly) dbRead = !data.length || 'is_read' in data[0];
  const known = new Set(rows.map(r => r.id)), fresh = initial ? [] : data.filter(r => !known.has(r.id));
  rows = data; build();
  if (fresh.length) { toast('New inquiry from ' + fresh[0].name + (fresh.length > 1 ? ' and ' + (fresh.length - 1) + ' more' : '')); $('#bell').classList.remove('ring'); void $('#bell').offsetWidth; $('#bell').classList.add('ring'); }
}
function build() {
  const areas = [...new Set(rows.map(r => r.area))], fa = $('#fa').value, fs = $('#fs').value;
  $('#fa').replaceChildren(new Option('All practice areas', ''), ...areas.map(a => new Option(a, a, false, a === fa)));
  $('#fs').replaceChildren(new Option('All statuses', ''), ...STATUS.map(s => new Option(s, s, false, s === fs)));
  render(); bell();
}
function bell() {
  const u = unread(), n = $('#bn');
  n.hidden = !u.length; n.textContent = u.length > 99 ? '99+' : u.length;
  document.title = (u.length ? '(' + u.length + ') ' : '') + 'Admin | Aurel & Associates';
  $('#plist').replaceChildren(...(u.length ? u.slice(0, 6).map(r => el('li', {onclick: () => { $('#pop').hidden = true; view(r); }}, el('b', {textContent: r.name}), el('small', {textContent: r.area + ' · ' + ago(r.created_at)}))) : [el('li', {textContent: 'You are all caught up.', style: 'cursor:default'})]));
}
function render() {
  const q = $('#q').value.toLowerCase(), a = $('#fa').value, s = $('#fs').value, uo = $('#uo').checked, asc = $('#so').value === 'old';
  const stats = [['Total', rows.length, ''], ['Unread', unread().length, 'unread'], ...STATUS.map(x => [x, rows.filter(r => r.status === x).length, x])];
  $('#stats').replaceChildren(...stats.map(([l, n, k], i) => el('button', {className: card === k ? 'on' : '', style: 'animation-delay:' + i * 40 + 'ms', onclick: () => { card = card === k ? '' : k; if (k === 'unread') $('#uo').checked = card === 'unread'; else $('#fs').value = card; $('#uo').checked = card === 'unread'; render(); }}, el('b', {textContent: n}), el('span', {textContent: l}))));
  const list = rows.filter(r => (!a || r.area === a) && (!(s || (card && card !== 'unread' ? card : '')) || r.status === (s || card)) && (!uo || !isRead(r)) && (!q || [r.name, r.email, r.subject, r.id].join(' ').toLowerCase().includes(q)));
  if (asc) list.reverse();
  $('#sub').textContent = unread().length + ' unread · showing ' + list.length + ' of ' + rows.length;
  const tb = $('#rows'); tb.replaceChildren();
  if (!list.length) { tb.append(el('tr', {style: 'cursor:default'}, el('td', {colSpan: 5, className: 'empty', textContent: rows.length ? 'No inquiries match your filters.' : 'No inquiries yet. New submissions will appear here.'}))); return; }
  list.forEach((r, i) => {
    const sel = el('select', {ariaLabel: 'Status', onclick: e => e.stopPropagation()});
    STATUS.forEach(x => sel.append(new Option(x, x, false, x === r.status)));
    sel.onchange = () => setStatus(r, sel.value);
    const td = (l, ...k) => el('td', {}, ...k), L = (l, n) => (n.dataset.l = l, n);
    const act = el('td', {className: 'acts'}, el('button', {textContent: 'View', onclick: e => { e.stopPropagation(); view(r); }}), el('button', {textContent: isRead(r) ? 'Mark unread' : 'Mark read', onclick: e => { e.stopPropagation(); mark(r, !isRead(r)); }}), el('button', {className: 'del', textContent: 'Delete', onclick: e => { e.stopPropagation(); del(r); }}));
    const tr = el('tr', {className: isRead(r) ? '' : 'unread', style: 'animation-delay:' + Math.min(i, 12) * 30 + 'ms', onclick: () => view(r)},
      L('', el('td', {className: 'c1'}, el('span', {className: 'nm'}, el('span', {textContent: r.name}), el('small', {textContent: r.email + ' · ' + r.phone})))),
      L('Area', td('', r.area)), L('Submitted', td('', ago(r.created_at))), L('Status', el('td', {}, sel)), act);
    if (!isRead(r)) tr.querySelector('.nm span').prepend(el('i', {className: 'dot'}));
    tb.append(tr);
  });
}
['q', 'fa', 'fs', 'so', 'uo'].forEach(id => $('#' + id).addEventListener('input', () => { if (id === 'fs' || id === 'uo') card = ''; render(); }));
$('#refresh').onclick = async () => { await fetchRows(); toast('Up to date.'); };
$('#bell').onclick = e => { e.stopPropagation(); const p = $('#pop'); p.hidden = !p.hidden; $('#bell').setAttribute('aria-expanded', !p.hidden); };
document.addEventListener('click', e => { if (!e.target.closest('.bellwrap')) $('#pop').hidden = true; });
$('#markall').onclick = async () => { const u = unread(); if (!u.length) return; await Promise.all(u.map(r => mark(r, true, true))); build(); toast('All inquiries marked as read.'); };

async function mark(r, v, quiet) {
  if (dbRead) {
    const {error} = await sb.from('inquiries').update({is_read: v}).eq('id', r.id);
    if (error) { dbRead = false; toast('Read tracking needs the is_read column. Saved on this device only.', true); }
    else r.is_read = v;
  }
  if (!dbRead) { v ? local.add(r.id) : local.delete(r.id); localStorage.setItem('aurelRead', JSON.stringify([...local])); }
  if (!quiet) build();
}
async function setStatus(r, status) {
  if (readOnly) { r.status = status; render(); return toast('Demo only: this change is not saved.'); }
  const {error} = await sb.from('inquiries').update({status}).eq('id', r.id);
  if (error) { toast('Could not update the status.', true); render(); } else { r.status = status; render(); toast('Status set to ' + status + '.'); }
}
function del(r) {
  const d = $('#cf');
  d.replaceChildren(el('h2', {textContent: 'Delete inquiry?'}), el('p', {textContent: 'The inquiry from ' + r.name + ' and its attachments will be removed. This cannot be undone.'}),
    el('div', {className: 'row'}, el('button', {className: 'btn bad', textContent: 'Delete', onclick: async () => {
      d.close();
      if (readOnly) { rows = rows.filter(x => x.id !== r.id); $('#det').close(); build(); return toast('Demo only: nothing was actually deleted.'); }
      if (r.attachments && r.attachments.length) await sb.storage.from('inquiry-files').remove(r.attachments);
      const {error} = await sb.from('inquiries').delete().eq('id', r.id);
      if (error) toast('Could not delete the inquiry.', true); else { rows = rows.filter(x => x.id !== r.id); $('#det').close(); build(); toast('Inquiry deleted.'); }
    }}), el('button', {className: 'ghost', textContent: 'Cancel', onclick: () => d.close()})));
  d.showModal();
}
async function view(r) {
  const d = $('#det'), dl = el('dl');
  [['Name', r.name], ['Email', r.email], ['Phone', r.phone], ['Practice area', r.area], ['Preferred attorney', r.preferred_attorney || 'No preference'], ['Subject', r.subject], ['Concern', r.concern], ['Preferred date', r.preferred_date || 'None'], ['Contact by', r.contact_method], ['Status', r.status], ['Submitted', new Date(r.created_at).toLocaleString('en-PH')]]
    .forEach(([k, v]) => dl.append(el('dt', {textContent: k}), el('dd', {textContent: v})));
  const copy = el('button', {className: 'ghost', textContent: 'Copy email', onclick: () => navigator.clipboard.writeText(r.email).then(() => toast('Email copied.'))});
  d.replaceChildren(el('div', {className: 'dp'}, el('h2', {textContent: 'Inquiry ' + r.id.slice(0, 8)}),
    el('div', {className: 'row'}, el('a', {className: 'btn gold', textContent: 'Reply by email', href: 'mailto:' + r.email + '?subject=' + encodeURIComponent('Re: ' + r.subject)}), el('a', {className: 'ghost', textContent: 'Call', href: 'tel:' + r.phone.replace(/[^\d+]/g, '')}), copy),
    dl, el('div', {className: 'row'}, el('button', {className: 'ghost', textContent: 'Mark unread', onclick: async () => { await mark(r, false); d.close(); }}), el('button', {className: 'ghost', textContent: 'Close', onclick: () => d.close()}))));
  d.showModal();
  if (!isRead(r)) mark(r, true);
  if (r.attachments && r.attachments.length) {
    const {data} = await sb.storage.from('inquiry-files').createSignedUrls(r.attachments, 300);
    const box = el('div', {className: 'thumbs'});
    (data || []).forEach(x => x.signedUrl && box.append(el('a', {href: x.signedUrl, target: '_blank', rel: 'noopener'}, el('img', {src: x.signedUrl, alt: 'Attachment from client'}))));
    dl.append(el('dt', {textContent: 'Attachments'}), box);
  }
}
['det', 'cf'].forEach(id => $('#' + id).addEventListener('click', e => { if (e.target.id === id) e.target.close(); }));
