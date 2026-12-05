/* Clearsong: charts and search from Apple Music, previews in the page,
   full songs on the official services. Plain script, no build step. */
{
const LIVE_URL = 'https://clearsong-kappa.vercel.app/';
const SEARCH_STORES = ['us', 'gb', 'ca', 'fr', 'za', 'jm']; // Apple's search answers in these; others search the US catalogue
const IC = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="2.5" height="14" rx="1"/><path d="M19 6.2v11.6a1 1 0 0 1-1.55.83L9.3 13.2a1.4 1.4 0 0 1 0-2.4l8.15-5.43A1 1 0 0 1 19 6.2z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="16.5" y="5" width="2.5" height="14" rx="1"/><path d="M5 6.2v11.6a1 1 0 0 0 1.55.83l8.15-5.43a1.4 1.4 0 0 0 0-2.4L6.55 5.37A1 1 0 0 0 5 6.2z"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/></svg>'
};
const TZ = {'Africa/Lagos':'ng','Africa/Accra':'gh','Africa/Freetown':'sl','Africa/Monrovia':'lr','Africa/Johannesburg':'za','Africa/Nairobi':'ke','Africa/Kampala':'ug','Africa/Dar_es_Salaam':'tz','Africa/Dakar':'sn','Africa/Abidjan':'ci','Africa/Douala':'cm','Europe/London':'gb','Europe/Paris':'fr','America/Jamaica':'jm','America/Toronto':'ca','America/Vancouver':'ca'};

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = s => { if (!isFinite(s) || s < 0) return '0:00'; s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const lead = a => String(a || '').split(/\s*(?:,|&|\bfeat\.?\s|\bft\.?\s|\sx\s)\s*/i)[0].trim() || String(a || '');
const clean = t => String(t || '').replace(/\s*[([](?:feat|ft|with)\.?\s[^)\]]*[)\]]/ig, '').trim();
const mvTag = s => s.new ? '<small class="mv n" title="New this day">NEW</small>'
  : typeof s.mv !== 'number' ? '' : s.mv > 0 ? `<small class="mv up" title="Up ${s.mv}">\u25b2${s.mv}</small>`
  : s.mv < 0 ? `<small class="mv dn" title="Down ${-s.mv}">\u25bc${-s.mv}</small>` : '<small class="mv" title="Same place">\u2013</small>';
const art = (s, n) => s && s.art ? s.art.replace(/\{s\}/g, n) : '';

/* a sleeve drawn from the song's name, used when artwork can't load */
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function cover(key) {
  let s = hash(key) % 2147483646 + 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const P = ['#2335ff', '#ffe14a', '#ff5a36', '#141729', '#ff9ec7', '#f1eee4'];
  const i = Math.floor(r() * 6), j = (i + 1 + Math.floor(r() * 5)) % 6; let k = (j + 1 + Math.floor(r() * 4)) % 6; if (k === i) k = (k + 1) % 6;
  const cx = (50 + (r() - .5) * 36).toFixed(1), cy = (50 + (r() - .5) * 36).toFixed(1), R = 34 + r() * 10;
  let g = ''; for (let n = 0; n < 5; n++) g += `<circle cx="${cx}" cy="${cy}" r="${(R - 5 - n * 4.2).toFixed(1)}" fill="none" stroke="${P[i]}" stroke-opacity=".28" stroke-width=".8"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${P[i]}"/><circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="${P[j]}"/>${g}<circle cx="${cx}" cy="${cy}" r="${(R * .36).toFixed(1)}" fill="${P[k]}"/><circle cx="${cx}" cy="${cy}" r="2.6" fill="${P[i]}"/></svg>`;
}
const img = (s, n) => { const u = art(s, n); return u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" data-k="${esc(s.a + '|' + (s.al || s.t))}">` : cover(s.a + '|' + (s.al || s.t)); };
document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.k !== undefined) t.outerHTML = cover(t.dataset.k); }, true);

/* state */
let online = null, countries = [], cc = 'ng', ccName = '', updated = '', chart = [], full = false, view = 'chart';
let shown = [], queue = [], qi = -1, cur = null, sel = null, ctl = null, timer = 0, pendingId = null;
const priceCache = new Map();
const au = new Audio(); au.preload = 'none';
const np = $('#np'), wide = matchMedia('(min-width:900px)');

$('#prev').innerHTML = IC.prev; $('#next').innerHTML = IC.next; $('#pp').innerHTML = IC.play;

function guessCC() {
  const have = new Set(countries.map(c => c.cc));
  const pick = [store.get('cs.cc')];
  try { pick.push(TZ[Intl.DateTimeFormat().resolvedOptions().timeZone]); } catch (e) {}
  for (const l of navigator.languages || []) pick.push((l.split('-')[1] || '').toLowerCase());
  pick.push('ng');
  return pick.find(c => c && have.has(c)) || countries[0].cc;
}

/* ---------- services ---------- */
function appleUrl(s) { try { const u = new URL(s.url); u.searchParams.delete('uo'); return u.toString(); } catch (e) { return s.url || 'https://music.apple.com/'; } }
function services(s) {
  const q = lead(s.a) + ' ' + clean(s.t), e = encodeURIComponent(q);
  return [
    ['Audiomack', 'https://audiomack.com/search?q=' + e, 'Search'],
    ['Boomplay', 'https://www.boomplay.com/search/default/' + e, 'Search'],
    ['Spotify', 'https://open.spotify.com/search/' + e, 'Search'],
    ['Apple Music', appleUrl(s), 'Song page', true],
    ['YouTube', 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q + ' official'), 'Official video'],
    ['YouTube Music', 'https://music.youtube.com/search?q=' + e, 'Search'],
    ['Deezer', 'https://www.deezer.com/search/' + e, 'Search']
  ];
}
const money = (p, c) => { try { return new Intl.NumberFormat(undefined, {style: 'currency', currency: c, minimumFractionDigits: p % 1 ? 2 : 0}).format(p); } catch (e) { return p + ' ' + c; } };

/* ---------- list ---------- */
const isPlaying = s => cur && s && s.id === cur.id && !au.paused;
function render(list, kind, empty) {
  shown = list;
  $('#res').classList.toggle('search', kind !== 'chart');
  $('#more').hidden = !(kind === 'chart' && !full && chart.length > 25);
  if (!list.length) { $('#list').innerHTML = `<li class="empty">${esc(empty || 'Nothing here.')}</li>`; return; }
  $('#list').innerHTML = list.map((s, i) => `<li class="row${cur && s.id === cur.id ? ' on' : ''}${isPlaying(s) ? ' playing' : ''}" data-i="${i}">
<span class="rk">${i + 1}${kind === 'chart' ? mvTag(s) : ''}</span><div class="cv">${img(s, 120)}<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></div>
<div class="tx"><b>${esc(s.t)}${s.x ? '<i class="e" title="Explicit">E</i>' : ''}</b><span>${esc(s.a)}${s.al ? ' · ' + esc(s.al) : ''}</span></div>
<span class="len">${s.ms ? fmt(s.ms / 1000) : ''}</span>
<button class="pb" type="button" data-act="pv" aria-label="Preview ${esc(s.t)}">${isPlaying(s) ? IC.pause : IC.play}</button>
<button class="fb" type="button" data-act="full" aria-label="Play the full song: ${esc(s.t)}">${IC.out}<em>Full song</em></button></li>`).join('');
}
function setMode(text, off) {
  const m = $('#mode'); m.classList.toggle('off', !!off);
  const sp = m.querySelector('span'); sp.textContent = text;
  if (off) { sp.append(' '); const a = document.createElement('a'); a.href = LIVE_URL; a.textContent = 'Open the live site'; sp.append(a); sp.append('.'); }
}
function chartMode() {
  if (online === false) return setMode('This copy can’t reach Apple, so artwork, previews and search are off.', true);
  let when = '';
  if (updated) { const d = new Date(updated); when = d.toDateString() === new Date().toDateString() ? 'today' : d.toLocaleDateString(undefined, {day: 'numeric', month: 'long'}); }
  setMode(`Apple Music’s most-played songs${when ? ', updated ' + when : ''}. Tap a song to hear a 30-second preview.`);
}
function showChart() {
  view = 'chart'; if (ctl) ctl.abort();
  $('#rtitle').textContent = ccName ? 'Top songs in ' + ccName : 'Top songs';
  $('#back').hidden = true; $('#ctyl').hidden = false;
  chartMode();
  render(full ? chart : chart.slice(0, 25), 'chart');
}

async function loadChart(c) {
  cc = c; store.set('cs.cc', c); full = false;
  $('#cty').value = c;
  if (view === 'chart') $('#list').innerHTML = '<li class="sk"></li>'.repeat(6);
  try {
    const r = await fetch('data/charts/' + c + '.json'); if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    chart = (d.songs || []).map(s => ({...s, sc: c})); ccName = d.name; updated = d.updated;
  } catch (e) {
    chart = []; ccName = (countries.find(x => x.cc === c) || {}).name || '';
    if (view === 'chart') { $('#list').innerHTML = '<li class="err">The chart didn’t load.<button type="button" id="retry">Try again</button></li>'; $('#retry').onclick = () => loadChart(c); }
    return;
  }
  if (view === 'chart') showChart();
  chips(); crate();
  if (pendingId) openPending();
  else if (!sel || !cur) select(chart[0], false);
}
function chips() {
  const seen = new Set(), out = [];
  for (const s of chart) { const a = lead(s.a); if (!seen.has(a.toLowerCase())) { seen.add(a.toLowerCase()); out.push(a); } if (out.length === 6) break; }
  $('#chips').innerHTML = out.length ? '<span>Trending:</span>' + out.map(a => `<button type="button" data-q="${esc(a)}">${esc(a)}</button>`).join('') : '';
}
function crate() {
  $('#crate').innerHTML = chart.slice(0, 5).map((s, i) => `<div class="sl" style="--r:${[-14, -6, 2, 9, 16][i]}deg;--x:${i * 34}px;--y:${[34, 14, 2, 16, 38][i]}px">${img(s, 400)}</div>`).join('') + (chart.length ? `<span class="tag">No. 1 in ${esc(ccName)}</span>` : '');
}

/* ---------- search ---------- */
const fromItunes = (r, sc) => ({id: String(r.trackId), t: r.trackName, a: r.artistName, al: r.collectionName, col: r.collectionId ? String(r.collectionId) : null,
  art: (r.artworkUrl100 || '').replace('100x100bb', '{s}x{s}bb'), url: r.trackViewUrl, pv: r.previewUrl, ms: r.trackTimeMillis,
  rel: (r.releaseDate || '').slice(0, 10), g: r.primaryGenreName, x: r.trackExplicitness === 'explicit', price: r.trackPrice > 0 ? r.trackPrice : null, cur: r.currency, sc});
async function getJSON(url, signal) { const r = await fetch(url, {signal}); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
async function search(q) {
  view = 'search';
  $('#rtitle').textContent = `Results for “${q}”`;
  $('#back').hidden = false; $('#ctyl').hidden = true; $('#more').hidden = true;
  if (online === false) { setMode('This copy can’t reach Apple, so search is off.', true); return render([], 'search', 'Search works on the live site.'); }
  if (ctl) ctl.abort(); const my = ctl = new AbortController(); const to = setTimeout(() => my.abort(), 15000);
  $('#list').innerHTML = '<li class="sk"></li>'.repeat(6); setMode('Searching Apple Music…');
  const sc = SEARCH_STORES.includes(cc) ? cc : 'us';
  try {
    const p = new URLSearchParams({term: q, media: 'music', entity: 'song', limit: '40', country: sc});
    const d = await getJSON('https://itunes.apple.com/search?' + p, my.signal);
    const seen = new Set(), list = [];
    for (const r of d.results || []) if (r.kind === 'song' && !seen.has(r.trackId)) { seen.add(r.trackId); list.push(fromItunes(r, sc)); }
    if (my !== ctl) return;
    setMode(list.length ? `${list.length} songs from Apple Music. Tap one to hear a preview, or Full song for where to play it.` : 'Searched Apple Music.');
    render(list, 'search', `No songs matched “${q}”. Check the spelling or try the artist’s name.`);
  } catch (e) {
    if (my !== ctl) return;
    setMode('Apple Music didn’t answer.');
    $('#list').innerHTML = '<li class="err">The search didn’t go through. Check your connection.<button type="button" id="retry">Try again</button></li>';
    $('#retry').onclick = () => search(q);
  } finally { clearTimeout(to); }
}

/* ---------- the song card ---------- */
function select(s, open) {
  if (!s) return; sel = s;
  $('#npc').innerHTML = img(s, 600);
  $('#npt').textContent = s.t;
  $('#npa').textContent = s.a; $('#npa').dataset.q = lead(s.a);
  $('#npf').textContent = [s.al, (s.rel || '').slice(0, 4), s.g].filter(Boolean).join(' · ');
  const hist = s.sc === cc && s.days > 1 && ccName ? `Peak No. ${s.peak} \u00b7 ${s.days} days in ${ccName}\u2019s top 100` : '';
  $('#nph').textContent = hist; $('#nph').hidden = !hist;
  $('#svc').innerHTML = services(s).map(([n, u, h, d]) => `<a href="${esc(u)}" target="_blank" rel="noopener"${d ? ' class="direct"' : ''}><b>${n}</b><span>${h}</span></a>`).join('');
  const ew = $('#embedw'); ew.hidden = !s.col; ew.querySelector('iframe')?.remove(); $('#npembed').hidden = false;
  keep(s); syncCard();
  if (open) { if (wide.matches) { const r = np.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) np.scrollIntoView({behavior: 'smooth', block: 'start'}); } else np.classList.add('open'); }
  if (!cur) bar(s);
}
async function keep(s) {
  const box = $('#keep'), name = ccName || 'this country';
  const show = (price, c, url, unknown) => {
    if (sel !== s) return;
    if (unknown) {
      const u = new URL(appleUrl(s)); u.searchParams.set('app', 'itunes');
      box.innerHTML = `<a class="btn wide" href="${esc(u.toString())}" target="_blank" rel="noopener">Look for it on iTunes</a><p class="fine">For iPhone, iPad, Mac or PC. The iTunes Store shows the price where you are.</p>`;
      return;
    }
    if (!price) { box.innerHTML = `<p class="fine" style="margin-top:0">Not sold as a download in ${esc(name)}’s iTunes Store.</p>`; return; }
    const u = new URL(url || appleUrl(s)); u.searchParams.delete('uo'); u.searchParams.set('app', 'itunes');
    box.innerHTML = `<a class="btn wide" href="${esc(u.toString())}" target="_blank" rel="noopener">Buy on iTunes · ${esc(money(price, c))}</a><p class="fine">For iPhone, iPad, Mac or PC. A bought download is yours to keep.</p>`;
  };
  if (s.sc === cc) return show(s.price, s.cur, s.url);
  const key = s.id + '/' + cc;
  if (priceCache.has(key)) { const p = priceCache.get(key); return show(p.price, p.cur, p.url, p.unknown); }
  if (online === false) return show(s.price, s.cur, s.url);
  box.innerHTML = '<p class="fine" style="margin-top:0">Checking the iTunes price…</p>';
  try {
    const d = await getJSON(`https://itunes.apple.com/lookup?id=${encodeURIComponent(s.id)}&country=${cc}`);
    const r = (d.results || [])[0]; const p = r ? {price: r.trackPrice > 0 ? r.trackPrice : null, cur: r.currency, url: r.trackViewUrl} : {unknown: true};
    priceCache.set(key, p); show(p.price, p.cur, p.url, p.unknown);
  } catch (e) { show(null, null, null, true); }
}
function syncCard() { const on = sel && isPlaying(sel); $('#nppv').textContent = on ? 'Pause preview' : 'Play preview'; }

/* ---------- previews ---------- */
function bar(s) {
  if (!s) return;
  $('#bcv').innerHTML = img(s, 120); $('#bt').textContent = s.t; time();
}
function time() {
  const s = cur || sel; if (!s) return;
  const d = isFinite(au.duration) && au.duration > 0 ? au.duration : 30, c = cur ? au.currentTime : 0, p = Math.min(100, c / d * 100);
  $('#seek').value = Math.round(p * 10); $('#seek').style.setProperty('--p', p + '%');
  $('#bs').textContent = (cur ? fmt(c) + ' / ' + fmt(d) + ' preview' : 'Preview') + ' · ' + s.a;
}
function sync() {
  const on = !au.paused;
  $('#pp').innerHTML = on ? IC.pause : IC.play; $('#pp').setAttribute('aria-label', on ? 'Pause' : 'Play');
  document.querySelectorAll('.row').forEach(r => {
    const s = shown[+r.dataset.i], me = !!(s && cur && s.id === cur.id);
    r.classList.toggle('on', me); r.classList.toggle('playing', me && on);
    const b = r.querySelector('.pb'); if (b) b.innerHTML = me && on ? IC.pause : IC.play;
  });
  syncCard();
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
}
function playAt(i, list) {
  const s = list[i]; if (!s) return;
  if (!s.pv) { select(s, false); toast('No preview for this song. Try Full song.'); return; }
  queue = list; qi = i; cur = s;
  au.src = s.pv; au.play().catch(() => {});
  select(s, false); bar(s); sync(); session(s);
}
function toggle() {
  if (!cur) { const s = sel; if (!s) return; const i = shown.findIndex(x => x.id === s.id); return i >= 0 ? playAt(i, shown) : playAt(0, [s]); }
  au.paused ? au.play().catch(() => toast('This preview would not play.')) : au.pause();
}
function step(d) { const n = qi + d; if (n >= 0 && n < queue.length) playAt(n, queue); else if (d < 0) au.currentTime = 0; }
function session(s) {
  if (!('mediaSession' in navigator)) return;
  try { navigator.mediaSession.metadata = new MediaMetadata({title: s.t, artist: s.a, album: s.al || '', artwork: art(s, 512) ? [{src: art(s, 512), sizes: '512x512', type: 'image/jpeg'}] : []}); } catch (e) {}
}
if ('mediaSession' in navigator) {
  const h = {play: () => au.play(), pause: () => au.pause(), previoustrack: () => step(-1), nexttrack: () => step(1)};
  for (const k in h) { try { navigator.mediaSession.setActionHandler(k, h[k]); } catch (e) {} }
}
let tt = 0; function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2800); }

au.addEventListener('play', sync); au.addEventListener('pause', sync);
au.addEventListener('timeupdate', time); au.addEventListener('loadedmetadata', time);
au.addEventListener('ended', () => { if (qi < queue.length - 1) step(1); else { au.currentTime = 0; sync(); } });
au.addEventListener('error', () => { if (!au.getAttribute('src')) return; toast(online === false ? 'Previews play on the live site.' : 'This preview would not play. Try Full song.'); sync(); });

/* ---------- events ---------- */
$('#seek').addEventListener('input', e => { if (cur && isFinite(au.duration)) au.currentTime = e.target.value / 1000 * au.duration; else e.target.value = 0; });
$('#pp').onclick = toggle; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
$('#full').onclick = () => select(cur || sel, true);
$('#meta').onclick = () => select(cur || sel, true);
$('#npx').onclick = () => np.classList.remove('open');
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') np.classList.remove('open');
  if (e.key === '/' && document.activeElement !== $('#q')) { e.preventDefault(); $('#q').focus(); }
});
$('#list').addEventListener('click', e => {
  const r = e.target.closest('.row'); if (!r) return; const i = +r.dataset.i, s = shown[i];
  if (e.target.closest('[data-act=full]')) return select(s, true);
  if (cur && s.id === cur.id) toggle(); else playAt(i, shown);
});
$('#nppv').onclick = () => { if (cur && sel && cur.id === sel.id) toggle(); else { const i = shown.findIndex(x => x.id === sel.id); i >= 0 ? playAt(i, shown) : playAt(0, [sel]); } };
$('#npa').onclick = e => { const q = e.currentTarget.dataset.q; if (!q) return; $('#q').value = q; np.classList.remove('open'); search(q); $('#charts').scrollIntoView({behavior: 'smooth'}); };
$('#npshare').onclick = async () => {
  if (!sel) return; const url = location.href.split('#')[0] + '#song-' + sel.id;
  try { if (navigator.share) { await navigator.share({title: sel.t + ' by ' + sel.a, text: 'Hear it and find where to play it in full', url}); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { toast(url); }
};
$('#npembed').onclick = () => {
  if (!sel || !sel.col) return;
  if (online === false) return toast('The Apple Music player works on the live site.');
  const f = document.createElement('iframe');
  f.src = `https://embed.music.apple.com/${sel.sc || cc}/album/${encodeURIComponent(sel.col)}?i=${encodeURIComponent(sel.id)}`;
  f.allow = 'autoplay *; encrypted-media *; clipboard-write'; f.title = 'Apple Music player'; f.loading = 'lazy';
  f.setAttribute('sandbox', 'allow-forms allow-popups allow-same-origin allow-scripts allow-top-navigation-by-user-activation');
  au.pause(); $('#npembed').hidden = true; $('#embedw').prepend(f);
};
$('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('#q').value = b.dataset.q; search(b.dataset.q); $('#charts').scrollIntoView({behavior: 'smooth'}); });
$('#sf').addEventListener('submit', e => { e.preventDefault(); clearTimeout(timer); const q = $('#q').value.trim(); q ? search(q) : showChart(); $('#q').blur(); if (q) $('#charts').scrollIntoView({behavior: 'smooth'}); });
$('#q').addEventListener('input', () => { clearTimeout(timer); const q = $('#q').value.trim(); timer = setTimeout(() => q.length >= 2 ? search(q) : !q && view !== 'chart' && showChart(), 450); });
$('#back').onclick = () => { $('#q').value = ''; showChart(); };
$('#more').onclick = () => { full = true; showChart(); };
$('#cty').addEventListener('change', e => loadChart(e.target.value));
const barRO = new ResizeObserver(() => document.documentElement.style.setProperty('--barh', $('#bar').offsetHeight + 'px')); barRO.observe($('#bar'));

/* a shared link: #song-<id> */
async function openPending() {
  const id = pendingId; pendingId = null;
  const hit = chart.find(s => s.id === id); if (hit) return select(hit, true);
  if (online === false) return select(chart[0], false);
  try {
    const d = await getJSON(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&country=${SEARCH_STORES.includes(cc) ? cc : 'us'}`);
    const r = (d.results || []).find(x => x.kind === 'song'); r ? select(fromItunes(r, SEARCH_STORES.includes(cc) ? cc : 'us'), true) : select(chart[0], false);
  } catch (e) { select(chart[0], false); }
}

/* start */
(async () => {
  const m = location.hash.match(/^#song-(\d+)$/); if (m) pendingId = m[1];
  const probe = (async () => {
    const c = new AbortController(), to = setTimeout(() => c.abort(), 6000);
    try { await getJSON('https://itunes.apple.com/search?term=clearsong&media=music&entity=song&limit=1', c.signal); online = true; } catch (e) { online = false; }
    clearTimeout(to); if (view === 'chart') chartMode();
  })();
  try {
    countries = (await (await fetch('data/charts/index.json')).json()).countries || [];
  } catch (e) { countries = []; }
  if (!countries.length) { $('#list').innerHTML = '<li class="err">The charts didn’t load. Refresh the page to try again.</li>'; return; }
  $('#cty').innerHTML = countries.map(c => `<option value="${esc(c.cc)}">${esc(c.name)}</option>`).join('');
  if (pendingId) await probe;
  await loadChart(guessCC());
})();
}
