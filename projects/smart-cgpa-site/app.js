/* Smart CGPA – built by Danasabe Ahmad. Full-precision maths; rounding only for display. */
const $ = id => document.getElementById(id);
const KEY = 'smartcgpa.v2';
const GP = Object.fromEntries(RULES.scale.map(r => [r[1], r[2]]));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f2 = n => (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2);
const norm = c => c.code.replace(/\s+/g, '').toUpperCase();
const klassIdx = g => RULES.classes.findIndex(c => g + 1e-9 >= c[0]);
const buzz = p => { try { if (!reduced() && navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
function bump(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

/* ---------- State ---------- */
const blank = () => ({ id: uid(), code: '', cu: 3, grade: '' });
const nextSem = () => {
  const l = S.semesters[S.semesters.length - 1];
  const [level, sem] = !l ? [100, 1] : l.sem == 1 ? [l.level, 2] : [Math.min(600, l.level + 100), 1];
  return { id: uid(), level, sem, courses: [blank(), blank(), blank()] };
};
let S = { semesters: [], policy: 'replace', profile: {} };
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
if (!Array.isArray(S.semesters) || !S.semesters.length) S.semesters = [nextSem()];
let warned = false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { if (!warned) { warned = true; setTimeout(() => toast('Cannot save on this device. Download a backup.'), 600); } } };
const snap = () => JSON.stringify(S);
function restore(j) { S = JSON.parse(j); $('policy').value = S.policy; renderSems(); update(); }

/* ---------- Calculation engine ---------- */
function compute() {
  const latest = {}, flat = [];
  S.semesters.forEach(s => s.courses.forEach(c => { if (!c.grade) return; flat.push({ s, c }); if (c.code.trim()) latest[norm(c)] = c.id; }));
  const eff = flat.filter(({ c }) => S.policy === 'all' || !c.code.trim() || latest[norm(c)] === c.id);
  const effIds = new Set(eff.map(x => x.c.id));
  let cu = 0, qp = 0;
  const sems = S.semesters.map(s => {
    let u = 0, q = 0;
    s.courses.forEach(c => { if (c.grade && effIds.has(c.id)) { u += c.cu; q += c.cu * GP[c.grade]; } });
    return { s, cu: u, qp: q, gpa: u ? q / u : null };
  });
  sems.forEach(x => { cu += x.cu; qp += x.qp; x.cgpa = cu ? qp / cu : null; });
  return { eff, effIds, sems, cu, qp, cgpa: cu ? qp / cu : 0, fails: eff.filter(({ c }) => GP[c.grade] < RULES.passPoint).length };
}

/* ---------- Animation helpers ---------- */
function countTo(el, to) {
  const from = el._v ?? 0; el._v = to; cancelAnimationFrame(el._r);
  if (reduced() || from === to) { el.textContent = Math.round(to); return; }
  const t0 = performance.now();
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / 900)), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) el._r = requestAnimationFrame(step); };
  el._r = requestAnimationFrame(step);
}
// Odometer: each digit is a vertical strip that rolls to its value
function odo(el, val) {
  if (!el._b) { el.innerHTML = [...'0.00'].map(ch => ch === '.' ? '<span class="dot">.</span>' : `<span class="dg"><span class="st">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<i>${n}</i>`).join('')}</span></span>`).join(''); el._b = true; }
  const ds = [...val].filter(c => c !== '.');
  el.querySelectorAll('.st').forEach((s, i) => { s.style.transitionDelay = i * 90 + 'ms'; s.style.transform = `translateY(${-ds[i] * 10}%)`; });
  el.dataset.v = val;
}
function confetti() {
  if (reduced()) return;
  const cv = $('fx'), x = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#e3a72f', '#2fc08c', '#0f8a62', '#7dd3fc', '#ffe29a', '#fca5a5'];
  const P = Array.from({ length: 130 }, () => ({ x: innerWidth / 2, y: innerHeight * .32, vx: (Math.random() - .5) * 15, vy: -Math.random() * 14 - 2, s: 5 + Math.random() * 6, c: cols[Math.random() * 6 | 0], r: Math.random() * 6, round: Math.random() > .6 }));
  let f = 0;
  (function tick() {
    x.clearRect(0, 0, cv.width, cv.height);
    P.forEach(p => { p.vy += .36; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += .2; x.fillStyle = p.c; x.save(); x.translate(p.x, p.y); x.rotate(p.r); if (p.round) { x.beginPath(); x.arc(0, 0, p.s / 2, 0, 7); x.fill(); } else x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .55); x.restore(); });
    if (++f < 130) requestAnimationFrame(tick); else x.clearRect(0, 0, cv.width, cv.height);
  })();
}
function toast(m, label, fn) {
  const t = $('toast'); t.textContent = m; t.classList.toggle('act', !!label);
  if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { fn(); t.classList.remove('show'); }; t.append(b); }
  t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), label ? 5500 : 2200);
}

/* ---------- Building the semester cards ---------- */
const opts = (arr, sel) => arr.map(([v, t]) => `<option value="${v}"${v == sel ? ' selected' : ''}>${t}</option>`).join('');
const LEVELS = [100, 200, 300, 400, 500, 600].map(l => [l, l + ' Level']);
const SEMS = [[1, '1st Semester'], [2, '2nd Semester']];
const UNITS = [1, 2, 3, 4, 5, 6].map(u => [u, u + (u > 1 ? ' Units' : ' Unit')]);
const GRADES = [['', '–'], ...RULES.scale.map(r => [r[1], r[1]])];
const TRASH = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11v6M14 11v6"/></svg>';
const rowHTML = c => `<div class="crow" data-id="${c.id}"><input class="code" value="${esc(c.code)}" placeholder="e.g. MTH101" maxlength="10" autocapitalize="characters" autocomplete="off"><select class="cu">${opts(UNITS, c.cu)}</select><select class="gr" data-g="${c.grade}">${opts(GRADES, c.grade)}</select><button class="x" type="button">×</button></div>`;
const semHTML = (s, i) => `<article class="sem" data-id="${s.id}" style="--i:${i}"><header><div class="sel"><select class="lv">${opts(LEVELS, s.level)}</select><select class="sm">${opts(SEMS, s.sem)}</select></div><button class="ic" type="button">${TRASH}</button></header><div class="cols"><span>Course code</span><span>Units</span><span>Grade</span><span></span></div><div class="rows">${s.courses.map(rowHTML).join('')}</div><div class="foot"><button class="addc" type="button">+ Add course</button><span class="sgpa">No grades yet</span></div></article>`;
const semOf = el => S.semesters.find(s => s.id === el.closest('.sem').dataset.id);
const courseOf = (s, el) => s.courses.find(c => c.id === el.closest('.crow').dataset.id);
function relabel(card) {
  const s = semOf(card), nm = `${s.level} Level ${s.sem == 1 ? 'first' : 'second'} semester`;
  card.querySelectorAll('.crow').forEach((r, i) => {
    r.querySelector('.code').setAttribute('aria-label', `${nm}, course ${i + 1} code`);
    r.querySelector('.cu').setAttribute('aria-label', `${nm}, course ${i + 1} credit units`);
    r.querySelector('.gr').setAttribute('aria-label', `${nm}, course ${i + 1} grade`);
    r.querySelector('.x').setAttribute('aria-label', `Remove course ${i + 1} from ${nm}`);
  });
  card.querySelector('.ic').setAttribute('aria-label', `Delete ${nm}`);
  card.querySelector('.lv').setAttribute('aria-label', 'Level'); card.querySelector('.sm').setAttribute('aria-label', 'Semester');
}
const relabelAll = () => document.querySelectorAll('.sem').forEach(relabel);
function renderSems() { $('sems').innerHTML = S.semesters.map(semHTML).join(''); relabelAll(); }
function addRow(s, card) {
  const c = blank(); s.courses.push(c);
  card.querySelector('.rows').insertAdjacentHTML('beforeend', rowHTML(c));
  card.querySelector('.crow:last-child .code').focus(); relabel(card);
}

/* ---------- Live updates (no re-render, so typing never loses focus) ---------- */
let prevK = null, prevC = null, prevCu = null;
function update(first) {
  const R = compute(); save();
  const k = R.cu ? klassIdx(R.cgpa) : -1, C = 2 * Math.PI * 66, ring = $('ringP'), frac = R.cgpa / RULES.maxPoint;
  odo($('cgpa'), f2(R.cgpa)); countTo($('sCu'), R.cu); countTo($('sQp'), R.qp);
  const rw = $('ringwrap');
  if (prevC !== null && Math.abs(R.cgpa - prevC) > 1e-9) bump(rw, 'flash');
  if (prevCu !== null && prevCu !== R.cu) { bump($('sCu'), 'bump'); bump($('sQp'), 'bump'); }
  prevC = R.cgpa; prevCu = R.cu;
  const last = [...R.sems].reverse().find(x => x.cu);
  $('sGpa').textContent = last ? f2(last.gpa) : '–';
  ring.style.strokeDasharray = C; ring.style.strokeDashoffset = C * (1 - frac);
  $('orbit').style.transform = `rotate(${frac * 360}deg)`; $('orbit').style.opacity = R.cu ? 1 : 0;
  const n = Math.round(frac * 60); [...$('ticks').children].forEach((t, i) => { t.style.transitionDelay = (i < n ? i * 14 : 0) + 'ms'; t.classList.toggle('on', i < n); });
  const pill = $('klass');
  if (k !== prevK) {
    pill.textContent = k < 0 ? 'Pick your first grade' : RULES.classes[k][1];
    pill.dataset.k = k < 0 ? '' : k; bump(pill, 'pop');
    if (k === 0 && prevK !== null && prevK !== 0 && !first) { confetti(); buzz([40, 30, 70]); }
    prevK = k;
  }
  const pct = Math.min(100, R.cu / RULES.totalUnits * 100);
  $('progress').style.width = pct + '%';
  $('progressText').textContent = `${R.cu} of ${RULES.totalUnits} units · ${Math.round(pct)}% of your degree`;
  $('miniG').textContent = f2(R.cgpa); $('miniC').textContent = k < 0 ? 'No grades yet' : RULES.classes[k][1];
  clearTimeout(update._l); update._l = setTimeout(() => { $('live').textContent = R.cu ? `CGPA ${f2(R.cgpa)}, ${RULES.classes[k][1]}, ${R.cu} units counted.` : 'No grades selected yet.'; }, 700);
  R.sems.forEach(x => {
    const card = document.querySelector(`.sem[data-id="${x.s.id}"]`); if (!card) return;
    const b = card.querySelector('.sgpa'), t = x.cu ? 'GPA ' + f2(x.gpa) : 'No grades yet';
    if (b.textContent !== t) { b.textContent = t; bump(b, 'tick'); }
    x.s.courses.forEach(c => { const row = card.querySelector(`.crow[data-id="${c.id}"]`); if (row) row.classList.toggle('rep', !!c.grade && !R.effIds.has(c.id)); });
  });
  if ($('insights').classList.contains('active')) insights(R, false);
}
function greet() {
  const h = new Date().getHours(), t = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening', n = ((S.profile || {}).pName || '').trim().split(/\s+/)[0];
  $('greet').innerHTML = `${t}${n ? ', <b>' + esc(n) + '</b>' : ''}`;
}

/* ---------- Insights, chart, distribution, planner, roadmap ---------- */
function insights(R, animate) {
  const L = [];
  if (!R.cu) L.push('Pick grades on the Calculate tab to see insights.');
  else {
    const g = R.sems.filter(x => x.cu);
    if (g.length > 1) { const d = g[g.length - 1].gpa - g[g.length - 2].gpa; L.push(d >= 0 ? `Your last semester GPA rose by ${f2(d)}. Keep going.` : `Your last semester GPA fell by ${f2(-d)}. Check which courses pulled it down.`); }
    const dr = R.eff.map(({ c }) => ({ c, loss: c.cu * (RULES.maxPoint - GP[c.grade]) })).sort((a, b) => b.loss - a.loss)[0];
    if (dr.loss > 0) L.push(`${esc(dr.c.code || 'One course')} cost you the most: ${dr.loss} quality points below a perfect grade.`);
    if (R.fails) L.push(`You have ${R.fails} failed course${R.fails > 1 ? 's' : ''}. Add the retake in a later semester with the same course code and the old grade is replaced.`);
    const pending = S.semesters.reduce((n, s) => n + s.courses.filter(c => c.code.trim() && !c.grade).length, 0);
    if (pending) L.push(`${pending} course${pending > 1 ? 's have' : ' has'} no grade yet and ${pending > 1 ? 'are' : 'is'} not counted.`);
  }
  $('ins').innerHTML = L.map(x => `<li>${x}</li>`).join('');
  chart(R, animate); dist(R); planner(R);
}
function dist(R) {
  const cnt = {}; RULES.scale.forEach(r => cnt[r[1]] = 0); R.eff.forEach(({ c }) => cnt[c.grade]++);
  const mx = Math.max(1, ...Object.values(cnt));
  $('dist').innerHTML = R.eff.length ? RULES.scale.map(r => `<div class="ds"><b class="gr" data-g="${r[1]}">${r[1]}</b><div class="rb"><i style="--w:${cnt[r[1]] / mx * 100}%"></i></div><em>${cnt[r[1]]}</em></div>`).join('') : '<p class="muted small">Your grades will appear here.</p>';
}
function chart(R, animate) {
  const cv = $('chart'), rows = R.sems.filter(x => x.cu), has = rows.length > 0;
  cv.style.display = has ? 'block' : 'none'; $('chartEmpty').style.display = has ? 'none' : 'block';
  if (!has) return;
  const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = 200;
  cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d'), css = getComputedStyle(document.documentElement);
  const mute = css.getPropertyValue('--mute'), green = css.getPropertyValue('--green').trim(), line = css.getPropertyValue('--line');
  const n = rows.length, slot = (w - 34) / n, bw = Math.min(44, slot * .6);
  const draw = k => {
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); x.font = '11px system-ui';
    for (let g = 0; g <= 5; g++) { const y = 20 + 150 - g * 30; x.strokeStyle = line; x.beginPath(); x.moveTo(26, y); x.lineTo(w, y); x.stroke(); x.fillStyle = mute; x.textAlign = 'left'; x.fillText(g, 6, y + 4); }
    rows.forEach((r, i) => {
      const cx = 34 + slot * i + slot / 2, bh = r.gpa * 30 * k, gr = x.createLinearGradient(0, 170 - bh, 0, 170);
      gr.addColorStop(0, '#14b37d'); gr.addColorStop(1, green + '66'); x.fillStyle = gr;
      x.beginPath(); if (x.roundRect) x.roundRect(cx - bw / 2, 170 - bh, bw, bh, Math.max(0, Math.min(8, bh / 2, bw / 2))); else x.rect(cx - bw / 2, 170 - bh, bw, bh); x.fill();
      x.fillStyle = mute; x.textAlign = 'center'; x.globalAlpha = k; x.fillText(f2(r.gpa), cx, 164 - bh); x.globalAlpha = 1;
      x.fillText(`${r.s.level}L S${r.s.sem}`, cx, 190);
    });
    x.strokeStyle = '#e3a72f'; x.lineWidth = 2.5; x.lineJoin = 'round'; x.beginPath();
    rows.forEach((r, i) => { const cx = 34 + slot * i + slot / 2, y = 170 - r.cgpa * 30 * k; i ? x.lineTo(cx, y) : x.moveTo(cx, y); }); x.stroke();
    rows.forEach((r, i) => { const cx = 34 + slot * i + slot / 2; x.fillStyle = '#e3a72f'; x.beginPath(); x.arc(cx, 170 - r.cgpa * 30 * k, 4.5, 0, 7); x.fill(); });
  };
  if (!animate || reduced()) return draw(1);
  const t0 = performance.now(); cancelAnimationFrame(cv._r);
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / 1000)); draw(1 - Math.pow(1 - k, 3)); if (k < 1) cv._r = requestAnimationFrame(step); };
  cv._r = requestAnimationFrame(step);
}
const gl = p => RULES.scale.find(r => r[2] === p)[1];
function recipe(n) {
  if (n <= RULES.passPoint) return ' Passing grades are enough.';
  const f = Math.floor(n), fr = n - f;
  if (fr < .02 || f >= RULES.maxPoint) return ` That means grade ${gl(Math.min(f, RULES.maxPoint))} across the board.`;
  return ` Roughly ${Math.round(fr * 100)}% of your units at ${gl(f + 1)} and the rest at ${gl(f)}.`;
}
function roadmap(R, rem) {
  const el = $('road');
  if (!R.cu) { el.innerHTML = '<p class="muted small">Pick some grades first.</p>'; return; }
  const cur = klassIdx(R.cgpa);
  el.innerHTML = RULES.classes.slice(0, -1).map(([t, name], i) => {
    const need = (t * (R.cu + rem) - R.qp) / rem; let st, cl = '', w;
    if (need <= 0) { st = 'Secured'; cl = 'ok'; w = 100; } else if (need > RULES.maxPoint + 1e-9) { st = 'Out of reach'; cl = 'no'; w = 100; } else { st = 'Need GPA ' + f2(need); w = need / RULES.maxPoint * 100; }
    return `<div class="rd${i === cur ? ' now' : ''}"><div><b>${name}</b><span>${f2(t)} and above</span></div><div class="rb"><i class="${cl}" style="--w:${w}%"></i></div><em>${st}</em></div>`;
  }).join('');
}
function planner(R) {
  R = R || compute();
  const t = +$('pTarget').value, rem = +$('pRemain').value;
  if (!(rem > 0) || !(t >= 0 && t <= 5)) { $('pResult').textContent = 'Enter a target between 0 and 5 and the units you still have to take.'; $('road').innerHTML = ''; }
  else {
    const need = (t * (R.cu + rem) - R.qp) / rem, max = (R.qp + RULES.maxPoint * rem) / (R.cu + rem);
    let h = `Best possible CGPA: <b>${f2(max)}</b> (all A's in ${rem} units).<br>`;
    if (need > RULES.maxPoint + 1e-9) h += `<span class="no"><b>Not achievable.</b></span> You would need a GPA of ${f2(need)}, above the maximum of ${RULES.maxPoint}.`;
    else if (need <= 0) h += `<span class="ok"><b>Already secured.</b></span> Even with a GPA of 0 you would stay above ${f2(t)}.`;
    else h += `<span class="ok">Achievable.</span> You need an average GPA of <b>${f2(need)}</b> over the remaining ${rem} units${need > 4.5 ? ' – very demanding.' : '.'}${recipe(need)}`;
    $('pResult').innerHTML = h; roadmap(R, rem);
  }
  const u = +$('wUnits').value, g = +$('wGpa').value; $('wVal').textContent = f2(g);
  if (u > 0) {
    const p = v => (R.qp + u * v) / (R.cu + u), pk = klassIdx(p(g));
    $('wResult').innerHTML = `Projected CGPA: <b>${f2(p(g))}</b> (${RULES.classes[pk][1]})`;
    $('scen').innerHTML = [['Conservative', 3.0], ['Realistic', 4.0], ['Optimistic', 4.8]].map(([n, v]) => `<div>${n} (${v})<b>${f2(p(v))}</b></div>`).join('');
  }
}

/* ---------- Events: semesters and courses ---------- */
const sems = $('sems');
sems.addEventListener('input', e => { if (!e.target.classList.contains('code')) return; courseOf(semOf(e.target), e.target).code = e.target.value.toUpperCase().slice(0, 10); update(); });
sems.addEventListener('change', e => {
  const t = e.target, s = semOf(t);
  if (t.classList.contains('cu')) courseOf(s, t).cu = +t.value;
  else if (t.classList.contains('gr')) { courseOf(s, t).grade = t.value; t.dataset.g = t.value; bump(t, 'pulse'); buzz(8); }
  else if (t.classList.contains('lv') || t.classList.contains('sm')) {
    const card = t.closest('.sem'); s.level = +card.querySelector('.lv').value; s.sem = +card.querySelector('.sm').value;
    const before = S.semesters.map(x => x.id).join(); S.semesters.sort((a, b) => a.level - b.level || a.sem - b.sem);
    if (S.semesters.map(x => x.id).join() !== before) { renderSems(); document.querySelectorAll('.sem').forEach(c => c.style.animation = 'none'); } else relabelAll();
  } else return;
  update();
});
sems.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.classList.contains('code')) return;
  e.preventDefault(); const next = e.target.closest('.crow').nextElementSibling;
  next ? next.querySelector('.code').focus() : addRow(semOf(e.target), e.target.closest('.sem'));
});
sems.addEventListener('click', e => {
  const card = e.target.closest('.sem'); if (!card) return; const s = semOf(card), before = snap();
  if (e.target.closest('.addc')) { addRow(s, card); update(); }
  else if (e.target.closest('.x')) {
    const row = e.target.closest('.crow');
    if (s.courses.length === 1) { Object.assign(s.courses[0], { code: '', grade: '', cu: 3 }); card.querySelector('.rows').innerHTML = rowHTML(s.courses[0]); relabel(card); }
    else { s.courses = s.courses.filter(c => c.id !== row.dataset.id); row.classList.add('out'); const nx = row.nextElementSibling || row.previousElementSibling; if (nx) nx.querySelector('.code').focus(); setTimeout(() => { row.remove(); relabel(card); }, 240); }
    update(); toast('Course removed', 'Undo', () => restore(before));
  } else if (e.target.closest('.ic')) {
    if (S.semesters.length === 1) return toast('Keep at least one semester');
    S.semesters = S.semesters.filter(x => x !== s); card.classList.add('out'); setTimeout(() => card.remove(), 340); update();
    toast('Semester deleted', 'Undo', () => restore(before));
  }
});
$('addSem').onclick = () => {
  const s = nextSem(); S.semesters.push(s);
  $('sems').insertAdjacentHTML('beforeend', semHTML(s, 0));
  const card = $('sems').lastElementChild; card.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
  relabel(card); card.querySelector('.code').focus({ preventScroll: true }); update();
};

/* ---------- Tabs, scrolling, hover polish ---------- */
const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
function applyTab(id, focus) {
  tabs.forEach((x, i) => {
    const on = x.dataset.v === id; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
    if (on) { $('ind').style.transform = `translateX(${i * 100}%)`; if (focus) x.focus(); }
  });
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === id));
  scrollTo(0, 0); $('mini').classList.remove('show');
  if (id === 'insights') insights(compute(), true);
}
function showTab(id, focus) { if (document.startViewTransition && !reduced()) document.startViewTransition(() => applyTab(id, focus)); else applyTab(id, focus); }
tabs.forEach((b, i) => {
  b.onclick = () => showTab(b.dataset.v);
  b.onkeydown = e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); showTab(tabs[(i + step + tabs.length) % tabs.length].dataset.v, true); }
    else if (e.key === 'Home') { e.preventDefault(); showTab(tabs[0].dataset.v, true); }
    else if (e.key === 'End') { e.preventDefault(); showTab(tabs[tabs.length - 1].dataset.v, true); }
  };
});
$('who').onclick = () => { showTab('more'); setTimeout(() => document.querySelector('.about').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }), 120); };
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn,.addc,.addsem,.tabs button'); if (!b || reduced()) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), s = document.createElement('span');
  s.className = 'rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(s); setTimeout(() => s.remove(), 650);
});
if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => $('mini').classList.toggle('show', !en.isIntersecting && $('calc').classList.contains('active')), { rootMargin: '-60px 0px 0px 0px' }).observe($('hero'));
const tt = $('toTop'), TC = 2 * Math.PI * 19; $('topP').style.strokeDasharray = TC; let tick = false;
addEventListener('scroll', () => { if (tick) return; tick = true; requestAnimationFrame(() => { tick = false; const max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? scrollY / max : 0; $('topP').style.strokeDashoffset = TC * (1 - p); tt.classList.toggle('show', scrollY > 360); }); }, { passive: true });
tt.onclick = () => scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
const hero = $('hero');
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduced()) {
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height; hero.style.transform = `perspective(900px) rotateX(${(.5 - py) * 5}deg) rotateY(${(px - .5) * 6}deg)`; hero.style.setProperty('--mx', px * 100 + '%'); hero.style.setProperty('--my', py * 100 + '%'); });
  hero.addEventListener('pointerleave', () => { hero.style.transform = ''; });
}
if ('IntersectionObserver' in window && !reduced()) {
  const io = new IntersectionObserver(es => es.forEach((e, i) => { if (!e.isIntersecting) return; const el = e.target; el.style.transitionDelay = i * 70 + 'ms'; el.classList.add('in'); io.unobserve(el); setTimeout(() => { el.classList.remove('rv', 'in'); el.style.transitionDelay = ''; }, 1000 + i * 70); }), { threshold: .08 });
  document.querySelectorAll('.card,.addsem').forEach(el => { el.classList.add('rv'); io.observe(el); });
}

/* ---------- Settings, statement, backup ---------- */
['pTarget', 'pRemain', 'wUnits', 'wGpa'].forEach(i => $(i).oninput = () => planner());
$('policy').value = S.policy; $('policy').onchange = () => { S.policy = $('policy').value; update(); };
$('gradeTable').innerHTML = '<tr><th>Score</th><th>Grade</th><th>Point</th></tr>' + RULES.scale.map((r, i) => `<tr><td>${r[0]}–${i ? RULES.scale[i - 1][0] - 1 : 100}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
['pName', 'pMatric', 'pDept'].forEach(i => { $(i).value = (S.profile || {})[i] || ''; $(i).oninput = () => { S.profile = S.profile || {}; S.profile[i] = $(i).value; save(); if (i === 'pName') greet(); }; });
$('printBtn').onclick = () => {
  const R = compute(), P = S.profile || {}, now = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const rows = R.sems.filter(x => x.cu).map(x => `<h2>${x.s.level} Level · ${x.s.sem == 1 ? 'First' : 'Second'} semester</h2><table><tr><th>Course</th><th>Units</th><th>Grade</th><th>Points</th></tr>` +
    x.s.courses.filter(c => c.grade && R.effIds.has(c.id)).map(c => `<tr><td>${esc(c.code || '—')}</td><td>${c.cu}</td><td>${c.grade}</td><td>${c.cu * GP[c.grade]}</td></tr>`).join('') + `<tr><td colspan="3"><b>Semester GPA</b></td><td><b>${f2(x.gpa)}</b></td></tr></table>`).join('');
  $('statement').innerHTML = `<div class="st"><h1>Statement of Result</h1><div class="meta"><span>Name: <b>${esc(P.pName || '')}</b></span><span>Matric no: <b>${esc(P.pMatric || '')}</b></span><span>Department: <b>${esc(P.pDept || '')}</b></span><span>Date: <b>${now}</b></span></div>${rows || '<p>No graded courses yet.</p>'}<div class="sum"><span>CGPA <b>${f2(R.cgpa)}</b> (${R.cu} units)</span><span>${R.cu ? RULES.classes[klassIdx(R.cgpa)][1] : ''}</span></div><small>Unofficial statement generated by Smart CGPA, designed by Danasabe Ahmad. Verify with the university before official use.</small></div>`;
  print();
};
$('exportBtn').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'smart-cgpa-backup.json'; a.click(); };
$('importFile').onchange = e => { const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (!Array.isArray(d.semesters) || !d.semesters.length) throw 0; S = Object.assign({ policy: 'replace', profile: {} }, d); $('policy').value = S.policy; renderSems(); update(true); greet(); toast('Backup restored'); } catch { toast('That file is not a valid backup'); } }; r.readAsText(e.target.files[0]); };
$('resetBtn').onclick = () => { if (confirm('Erase all grades on this device?')) { const b = snap(); S.semesters = [nextSem()]; renderSems(); update(); toast('All grades erased', 'Undo', () => restore(b)); } };
$('shareBtn').onclick = () => { const d = { title: 'Smart CGPA', text: 'Pick your grades, see your CGPA instantly, and install it free. Built by Danasabe Ahmad.', url: location.href.split('#')[0] }; navigator.share ? navigator.share(d).catch(() => {}) : navigator.clipboard.writeText(d.url).then(() => toast('Link copied')); };

/* ---------- Share card image ---------- */
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
$('shareImg').onclick = async () => {
  const R = compute(); if (!R.cu) return toast('Pick some grades first');
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), nm = ((S.profile || {}).pName || '').trim();
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#052e22'); g.addColorStop(1, '#0f8a62'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '600 44px system-ui,sans-serif'; x.fillText(nm ? nm + "'s CGPA" : 'My CGPA', W / 2, 150);
  x.lineWidth = 40; x.lineCap = 'round'; x.strokeStyle = '#ffffff22'; x.beginPath(); x.arc(W / 2, 560, 270, 0, 7); x.stroke();
  x.strokeStyle = '#e3a72f'; x.beginPath(); x.arc(W / 2, 560, 270, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * R.cgpa / RULES.maxPoint); x.stroke();
  x.fillStyle = '#fff'; x.font = '800 170px system-ui,sans-serif'; x.fillText(f2(R.cgpa), W / 2, 610); x.font = '36px system-ui,sans-serif'; x.fillStyle = '#ffffffb3'; x.fillText('out of 5.00', W / 2, 680);
  const label = RULES.classes[klassIdx(R.cgpa)][1]; x.font = '700 48px system-ui,sans-serif'; const w = x.measureText(label).width + 80;
  x.fillStyle = '#e3a72f'; x.beginPath(); if (x.roundRect) x.roundRect(W / 2 - w / 2, 930, w, 90, 45); else x.rect(W / 2 - w / 2, 930, w, 90); x.fill(); x.fillStyle = '#2b1d00'; x.fillText(label, W / 2, 992);
  x.fillStyle = '#ffffffcc'; x.font = '38px system-ui,sans-serif'; x.fillText(`${R.cu} units · ${R.qp} quality points`, W / 2, 1090);
  const ph = await loadImg('ahmad.jpg'); x.save(); x.beginPath(); x.arc(W / 2 - 250, 1230, 44, 0, 7); x.clip();
  if (ph) { const m = Math.min(ph.width, ph.height); x.drawImage(ph, (ph.width - m) / 2, (ph.height - m) / 2, m, m, W / 2 - 294, 1186, 88, 88); } else { x.fillStyle = '#e3a72f'; x.fillRect(W / 2 - 294, 1186, 88, 88); } x.restore();
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '600 34px system-ui,sans-serif'; x.fillText('Smart CGPA', W / 2 - 185, 1222); x.font = '28px system-ui,sans-serif'; x.fillStyle = '#ffffffa6'; x.fillText('by Danasabe Ahmad', W / 2 - 185, 1262);
  let blob; try { blob = await new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(), 'image/png')); } catch (e) { return toast('Could not make the image on this device'); }
  const file = new File([blob], 'my-cgpa.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My CGPA', text: `My CGPA is ${f2(R.cgpa)} (${label}). Calculate yours with Smart CGPA by Danasabe Ahmad.` }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-cgpa.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Card saved to your downloads');
};

/* ---------- Install, offline copy, self-check ---------- */
let deferred; const ib = $('installBtn');
const UA = navigator.userAgent, isIOS = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(UA), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; ib.hidden = false; });
async function installApp() {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; ib.hidden = true; return; }
  if (standalone) return toast('The app is already installed');
  const m = isIOS ? 'On iPhone: tap the Share icon in Safari, then "Add to Home Screen".' : isSafari ? 'In Safari choose File, then "Add to Dock".' : /android/i.test(UA) ? 'On Android Chrome: tap the three-dot menu, then "Install app" or "Add to Home screen".' : 'In Chrome or Edge: click the install icon at the right end of the address bar, or open the menu and choose "Install Smart CGPA".';
  alert(m + '\n\nStill nothing? Tap "Check app status" in the More tab, or use "Download offline copy".');
}
ib.onclick = installApp; $('instMore').onclick = installApp;
if (!standalone && (isIOS || isSafari)) { ib.hidden = false; ib.textContent = isIOS ? 'Add to Home Screen' : 'Add to Dock'; }
addEventListener('appinstalled', () => { ib.hidden = true; toast('Smart CGPA installed'); });
async function buildOffline() {
  const txt = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw 0; return r.text(); };
  const url = async u => { try { const r = await fetch(u); if (!r.ok) throw 0; const b = await r.blob(); return await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); } catch (e) { return ''; } };
  const [html, css, cfg, js] = await Promise.all(['index.html', 'style.css', 'config.js', 'app.js'].map(txt)), [ph, ic] = await Promise.all([url('ahmad.jpg'), url('icons/icon-192.png')]);
  const END = '</scr' + 'ipt>', safe = s => s.replace(/<\/script/gi, '<\\/script');
  return html.replace(/<link rel="manifest"[^>]*>/, '').replace(/<link rel="apple-touch-icon"[^>]*>/, '').replace(/<meta property="og:image"[^>]*>/, '')
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace('<script src="config.js">' + END, () => '<script>' + safe(cfg) + END).replace('<script src="app.js">' + END, () => '<script>' + safe(js) + END)
    .split('src="ahmad.jpg"').join(`src="${ph}"`).split('src="icons/icon-192.png"').join(`src="${ic}"`).replace('<link rel="icon" href="icons/icon-192.png">', `<link rel="icon" href="${ic}">`);
}
async function downloadOffline() {
  if (location.protocol === 'file:') return toast('You are already using the offline copy. Send this file to friends.');
  try { toast('Preparing your offline copy…'); const h = await buildOffline(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([h], { type: 'text/html' })); a.download = 'Smart-CGPA-offline.html'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Downloaded. Open it any time, no internet needed.'); }
  catch (e) { toast('Could not build the copy. Connect once and try again.'); }
}
$('dlOffline').onclick = downloadOffline;
async function checkApp() {
  const L = [], add = (ok, t, hint) => L.push(`<li class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${t}${ok || !hint ? '' : '<br><small>' + hint + '</small>'}</li>`);
  $('status').innerHTML = '<li>Checking…</li>';
  add(isSecureContext, 'Secure connection (https)', 'Open the site with https://');
  let man = null; try { const r = await fetch('manifest.json', { cache: 'no-cache' }); if (!r.ok) throw 0; man = await r.json(); add(true, 'App manifest found'); } catch (e) { add(false, 'App manifest found', 'Upload manifest.json in the same folder as index.html'); }
  if (man) { const bad = []; for (const i of man.icons || []) { try { const r = await fetch(i.src); if (!r.ok) throw 0; } catch (e) { bad.push(i.src); } } add(!bad.length, 'App icons found', 'Missing: ' + bad.join(', ') + '. Upload the whole icons folder.'); }
  let reg = null; try { reg = await navigator.serviceWorker.getRegistration(); } catch (e) {}
  add(!!reg, 'Offline engine (sw.js) running', 'Upload sw.js in the same folder, then reload the page twice.');
  let saved = false; try { saved = !!(await caches.match('index.html')) && !!(await caches.match('app.js')); } catch (e) {}
  add(saved, 'Files saved for offline use', 'Reload once while online and check again.');
  add(!!deferred || standalone, standalone ? 'Running as an installed app' : 'Browser is offering installation', 'Some browsers wait a little before offering it. Use the browser menu, or tap Install app above.');
  $('status').innerHTML = L.join('');
}
$('chk').onclick = checkApp;
const badge = $('offBadge');
if (location.protocol === 'file:') { badge.textContent = 'Offline copy'; badge.hidden = false; $('dlOffline').hidden = true; $('instMore').hidden = true; $('chk').hidden = true; $('offNote').textContent = 'You are using the offline copy. It works without internet. Send this file to friends on WhatsApp so they can use it too.'; ib.hidden = true; }
else if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(() => { badge.textContent = 'Works offline'; badge.title = 'Saved on this device'; badge.hidden = false; }).catch(() => {});
  const had = !!navigator.serviceWorker.controller;
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Updated. Reload for the newest version.'); });
}
addEventListener('offline', () => toast("You're offline. Everything still works."));
addEventListener('online', () => toast('Back online'));

/* ---------- Welcome sheet ---------- */
const wel = $('welcome'); let seen = false; try { seen = !!localStorage.getItem('smartcgpa.seen'); } catch (e) {}
function closeWelcome() {
  const n = $('wName').value.trim(); if (n) { S.profile = S.profile || {}; S.profile.pName = n; $('pName').value = n; save(); greet(); }
  wel.hidden = true; try { localStorage.setItem('smartcgpa.seen', '1'); } catch (e) {}
}
if (!seen) { wel.hidden = false; setTimeout(() => $('wName').focus(), 900); }
$('wGo').onclick = closeWelcome; $('wDl').onclick = () => { closeWelcome(); downloadOffline(); };
addEventListener('keydown', e => {
  if (wel.hidden) return;
  if (e.key === 'Escape') closeWelcome();
  if (e.key === 'Enter' && e.target === $('wName')) closeWelcome();
  if (e.key === 'Tab') { const f = [$('wName'), $('wGo'), $('wDl')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + 3) % 3].focus(); }
});
addEventListener('resize', () => { if ($('insights').classList.contains('active')) chart(compute(), false); });

/* ---------- Start ---------- */
(function ticks() { let s = ''; for (let i = 0; i < 60; i++) { const a = i * 6 * Math.PI / 180, l = i % 5 ? 2.2 : 4, r1 = 79.4 - l, x1 = 80 + r1 * Math.sin(a), y1 = 80 - r1 * Math.cos(a), x2 = 80 + 79.4 * Math.sin(a), y2 = 80 - 79.4 * Math.cos(a); s += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>`; } $('ticks').innerHTML = s; })();
renderSems(); greet();
const C0 = 2 * Math.PI * 66; $('ringP').style.strokeDasharray = C0; $('ringP').style.strokeDashoffset = C0;
requestAnimationFrame(() => requestAnimationFrame(() => update(true)));
