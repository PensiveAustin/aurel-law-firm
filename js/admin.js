/* Admin dashboard: Supabase Auth + inquiries table. Content from visitors is shown with textContent only. */
const cfg = window.SUPABASE || {}, $ = s => document.querySelector(s);
const STATUS = ['Pending', 'In Review', 'Contacted', 'Closed'];
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
let sb, rows = [];

if (!cfg.url || !cfg.anonKey) $('#setup').hidden = false;
else { sb = supabase.createClient(cfg.url, cfg.anonKey); start(); }

async function start() {
  const {data} = await sb.auth.getSession();
  data.session ? load() : ($('#login').hidden = false, $('#app').hidden = true);
}
$('#login').onsubmit = async e => {
  e.preventDefault(); $('#lerr').textContent = '';
  const f = new FormData(e.target);
  const {error} = await sb.auth.signInWithPassword({email: f.get('email'), password: f.get('password')});
  if (error) $('#lerr').textContent = error.message; else load();
};
$('#out').onclick = async () => { await sb.auth.signOut(); location.reload(); };

async function load() {
  const {data: me, error: ae} = await sb.from('admins').select('user_id');
  if (ae) { await sb.auth.signOut(); $('#login').hidden = false; $('#lerr').textContent = 'Could not check admin access: ' + ae.message + ' (run supabase/schema.sql).'; return; }
  if (!me || !me.length) { await sb.auth.signOut(); $('#login').hidden = false; $('#lerr').textContent = 'Signed in, but this account is not in the admins table yet.'; return; }
  const {data, error} = await sb.from('inquiries').select('*').order('created_at', {ascending: false});
  if (error) { $('#login').hidden = false; $('#lerr').textContent = 'Could not load inquiries: ' + error.message; return; }
  rows = data; $('#login').hidden = true; $('#app').hidden = false;
  const areas = [...new Set(rows.map(r => r.area))];
  $('#fa').replaceChildren(new Option('All practice areas', ''), ...areas.map(a => new Option(a, a)));
  $('#fs').replaceChildren(new Option('All statuses', ''), ...STATUS.map(s => new Option(s, s)));
  render();
}
function render() {
  const q = $('#q').value.toLowerCase(), a = $('#fa').value, s = $('#fs').value;
  const list = rows.filter(r => (!a || r.area === a) && (!s || r.status === s) && (!q || [r.name, r.email, r.subject, r.id].join(' ').toLowerCase().includes(q)));
  $('#stats').replaceChildren(...[['Total', rows.length], ...STATUS.map(x => [x, rows.filter(r => r.status === x).length])].map(([l, n]) => el('div', {}, el('b', {textContent: n}), l)));
  const tb = $('#rows'); tb.replaceChildren();
  if (!list.length) { tb.append(el('tr', {}, el('td', {colSpan: 8, textContent: rows.length ? 'No inquiries match your filters.' : 'No inquiries yet. New submissions will appear here.'}))); return; }
  list.forEach(r => {
    const sel = el('select', {ariaLabel: 'Status'});
    STATUS.forEach(x => sel.append(new Option(x, x, false, x === r.status)));
    sel.onchange = () => setStatus(r, sel.value);
    const T = t => el('td', {textContent: t});
    tb.append(el('tr', {}, T(r.id.slice(0, 8)), T(r.name), T(r.email), T(r.phone), T(r.area), T(new Date(r.created_at).toLocaleDateString('en-PH')), el('td', {}, sel),
      el('td', {}, el('button', {textContent: 'View', onclick: () => view(r)}), el('button', {textContent: 'Delete', onclick: () => del(r)}))));
  });
}
['q', 'fa', 'fs'].forEach(id => $('#' + id).addEventListener('input', render));
async function setStatus(r, status) {
  const {error} = await sb.from('inquiries').update({status}).eq('id', r.id);
  if (error) { alert('Could not update the status. Try again.'); render(); } else r.status = status, render();
}
async function del(r) {
  if (!confirm('Delete the inquiry from ' + r.name + '? This cannot be undone.')) return;
  if (r.attachments && r.attachments.length) await sb.storage.from('inquiry-files').remove(r.attachments);
  const {error} = await sb.from('inquiries').delete().eq('id', r.id);
  if (error) alert('Could not delete the inquiry.'); else { rows = rows.filter(x => x.id !== r.id); render(); }
}
async function view(r) {
  const d = $('#det'), dl = el('dl');
  [['Name', r.name], ['Email', r.email], ['Phone', r.phone], ['Practice area', r.area], ['Preferred attorney', r.preferred_attorney || 'No preference'], ['Subject', r.subject], ['Concern', r.concern], ['Preferred date', r.preferred_date || 'None'], ['Contact by', r.contact_method], ['Status', r.status], ['Submitted', new Date(r.created_at).toLocaleString('en-PH')]]
    .forEach(([k, v]) => dl.append(el('dt', {textContent: k}), el('dd', {textContent: v})));
  d.replaceChildren(el('h2', {textContent: 'Inquiry ' + r.id.slice(0, 8)}), dl, el('button', {className: 'btn gold', textContent: 'Close', onclick: () => d.close()}));
  if (r.attachments && r.attachments.length) {
    const {data} = await sb.storage.from('inquiry-files').createSignedUrls(r.attachments, 300);
    const box = el('div', {className: 'thumbs'});
    (data || []).forEach(x => x.signedUrl && box.append(el('a', {href: x.signedUrl, target: '_blank', rel: 'noopener'}, el('img', {src: x.signedUrl, alt: 'Attachment from client'}))));
    dl.append(el('dt', {textContent: 'Attachments'}), box);
  }
  d.showModal();
}

$('#fill').onclick = () => { const f = $('#login'); f.email.value = 'admin@gmail.com'; f.password.value = 'adminpass'; };
