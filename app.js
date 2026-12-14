/* ===== إعدادات ===== */
// لو عندك سيرفر للذكاء الاصطناعي حط رابطه هنا (يستقبل {prompt} ويرجّع {text}). لو فاضي، الخطة بتتولّد محليًا.
const CONFIG = { AI_ENDPOINT: '/api/ai' };

/* ===== أدوات ===== */
const $ = s => document.querySelector(s);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const todayStr = () => new Date().toISOString().slice(0, 10);
async function hash(p) {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mihrab:' + p));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch { return 'x' + btoa(unescape(encodeURIComponent(p))); }
}
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  kids.forEach(k => e.append(k)); return e;
}

/* ===== الحسابات (محلية داخل المتصفح للتجربة) ===== */
let mode = 'login', me = null, D = null;
const users = () => LS.get('mh_users', {});
const dataOf = u => LS.get('mh_data_' + u, { score: 0, subjects: [], tasks: [], log: [], streak: 0, last: '' });
const save = () => { LS.set('mh_data_' + me, D); };

function setMode(m) {
  mode = m;
  $('#tabLogin').classList.toggle('p', m === 'login');
  $('#tabSignup').classList.toggle('p', m === 'signup');
  $('#aName').hidden = $('#aAge').hidden = m === 'login';
  $('#aName').required = $('#aAge').required = m === 'signup';
  $('#aGo').textContent = m === 'login' ? 'دخول' : 'إنشاء الحساب';
  $('#aErr').textContent = '';
}
$('#tabLogin').onclick = () => setMode('login');
$('#tabSignup').onclick = () => setMode('signup');

$('#authForm').onsubmit = async e => {
  e.preventDefault();
  const u = $('#aUser').value.trim().toLowerCase(), p = $('#aPass').value, all = users();
  const err = t => $('#aErr').textContent = t;
  if (!/^[a-z0-9_]{3,20}$/.test(u)) return err('اسم المستخدم: حروف إنجليزي وأرقام من 3 لـ 20');
  if (mode === 'signup') {
    const age = +$('#aAge').value;
    if (all[u]) return err('اسم المستخدم مستخدم قبل كده');
    if (!(age >= 5 && age <= 99)) return err('اكتب عمر صحيح');
    all[u] = { name: $('#aName').value.trim() || u, age, pass: await hash(p) };
    LS.set('mh_users', all);
  } else if (!all[u] || all[u].pass !== await hash(p)) return err('بيانات الدخول غلط');
  LS.set('mh_session', u); start(u);
};
$('#logout').onclick = () => { stopTimer(); LS.set('mh_session', null); location.reload(); };

/* ===== النقاط والمستويات ===== */
const TITLES = ['مبتدئ', 'مجتهد', 'منظّم', 'متفوّق', 'محترف', 'أسطورة'];
function addScore(n) { D.score = Math.max(0, D.score + n); save(); renderScore(); }
function renderScore() {
  const lv = Math.floor(D.score / 100) + 1;
  $('#score').textContent = D.score;
  $('#lvl').textContent = `المستوى ${lv} · ${TITLES[Math.min(lv - 1, TITLES.length - 1)]}`;
  $('#streak').textContent = D.streak ? `🔥 ${D.streak} يوم متتالي` : '';
  $('#lvlbar').style.width = (D.score % 100) + '%';
}
function touchStreak() {
  const t = todayStr(); if (D.last === t) return;
  const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  D.streak = D.last === y ? D.streak + 1 : 1; D.last = t;
  addScore(10); // مكافأة أول جلسة في اليوم
}

/* ===== بدء التطبيق ===== */
function start(u) {
  me = u; D = dataOf(u);
  const info = users()[u];
  $('#auth').hidden = true; $('#app').hidden = false;
  $('#hello').textContent = `أهلًا ${info.name} 👋`;
  D.set = D.set || { f: info.age < 12 ? 15 : 25, b: 5, l: 15 };
  setupModes();
  renderScore(); renderSubjects(); renderTasks(); renderStats(); draw();
}

/* ===== التبويبات ===== */
$('#nav').onclick = e => {
  const t = e.target.dataset.t; if (!t) return;
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b === e.target));
  document.querySelectorAll('main section').forEach(s => s.classList.toggle('on', s.id === t));
  if (t === 'board') renderBoard();
};

/* ===== المواد ===== */
const DIFF = { 1: 'سهلة', 2: 'متوسطة', 3: 'صعبة' };
const daysLeft = d => d ? Math.ceil((new Date(d) - new Date(todayStr())) / 864e5) : null;
$('#sa').onclick = () => {
  const n = $('#sn').value.trim(); if (!n) return;
  D.subjects.push({ n, d: +$('#sd').value, e: $('#se').value, min: 0 });
  $('#sn').value = ''; $('#se').value = ''; save(); renderSubjects();
};
function renderSubjects() {
  const l = $('#sl'); l.textContent = '';
  D.subjects.forEach((s, i) => {
    const dl = daysLeft(s.e);
    const sub = `${DIFF[s.d]} · ${s.min} دقيقة مذاكرة` + (dl === null ? '' : dl >= 0 ? ` · باقي ${dl} يوم` : ' · الامتحان عدّى');
    const x = el('button', { className: 'x', textContent: '✕', onclick: () => { D.subjects.splice(i, 1); save(); renderSubjects(); } });
    l.append(el('li', { className: 'item' }, el('div', { className: 'grow' }, s.n, el('small', { textContent: sub })), x));
  });
  if (!D.subjects.length) l.append(el('li', { className: 'note', textContent: 'ضيف موادك عشان نبني لك خطة.' }));
  const sel = $('#subSel'); sel.textContent = '';
  sel.append(el('option', { value: '', textContent: 'مذاكرة عامة (بدون مادة)' }));
  D.subjects.forEach((s, i) => sel.append(el('option', { value: i, textContent: s.n })));
}

/* ===== المهام ===== */
$('#ta').onclick = () => {
  const x = $('#tt').value.trim(); if (!x) return;
  D.tasks.push({ x, m: +$('#tm').value || 0, d: false });
  $('#tt').value = ''; $('#tm').value = ''; save(); renderTasks();
};
$('#tt').onkeydown = e => { if (e.key === 'Enter') $('#ta').click(); };
function renderTasks() {
  const l = $('#tl'); l.textContent = '';
  D.tasks.forEach((t, i) => {
    const c = el('input', { type: 'checkbox', checked: t.d, onchange() {
      t.d = c.checked; addScore(t.d ? 5 : -5); renderTasks(); renderStats();
    } });
    const x = el('button', { className: 'x', textContent: '✕', onclick: () => { D.tasks.splice(i, 1); save(); renderTasks(); renderStats(); } });
    l.append(el('li', { className: 'item' + (t.d ? ' d' : '') }, c, el('div', { className: 'grow' }, t.x, el('small', { textContent: t.m ? t.m + ' دقيقة' : '' })), x));
  });
  const d = D.tasks.filter(t => t.d).length, p = D.tasks.length ? Math.round(d / D.tasks.length * 100) : 0;
  $('#pb').style.width = p + '%';
  $('#pt').textContent = D.tasks.length ? `أنجزت ${d} من ${D.tasks.length} (${p}%)` : 'لسه مفيش مهام.';
}

/* ===== المؤقت ===== */
const C = 282.7; let mins = 25, left = 1500, run = false, end = 0, iv = null, focus = true, F = 25;
function setupModes() {
  const st = D.set; F = st.f;
  const box = $('#modes'); box.textContent = '';
  [[st.f, `تركيز ${st.f}`], [st.b, `راحة ${st.b}`], [st.l, `راحة طويلة ${st.l}`]].forEach(([m, t], i) =>
    box.append(el('button', { textContent: t, className: i ? '' : 'p', onclick(ev) {
      stopTimer(); mins = m; left = m * 60; focus = i === 0;
      [...box.children].forEach(x => x.classList.toggle('p', x === ev.target));
      $('#lbl').textContent = 'جاهز؟'; draw();
    } })));
  mins = st.f; left = st.f * 60; focus = true;
  $('#cf').value = st.f; $('#cb').value = st.b; $('#cl').value = st.l;
}
function draw() {
  const m = Math.floor(left / 60), s = left % 60;
  $('#clock').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  $('#arc').style.strokeDashoffset = C * (1 - left / (mins * 60));
}
function stopTimer() { run = false; clearInterval(iv); $('#go').textContent = 'ابدأ'; }
$('#go').onclick = () => {
  if (run) { left = Math.max(0, Math.round((end - Date.now()) / 1000)); stopTimer(); $('#lbl').textContent = 'متوقف'; draw(); return; }
  run = true; end = Date.now() + left * 1000;
  $('#go').textContent = 'إيقاف مؤقت'; $('#lbl').textContent = focus ? 'ركّز…' : 'استرح';
  iv = setInterval(() => {
    left = Math.max(0, Math.round((end - Date.now()) / 1000)); draw();
    if (left <= 0) finish();
  }, 500);
};
$('#rs').onclick = () => { stopTimer(); left = mins * 60; $('#lbl').textContent = 'جاهز؟'; draw(); };
function finish() {
  stopTimer(); $('#lbl').textContent = 'انتهت الجلسة 🎉';
  if (!focus) return;
  const t = todayStr(), si = $('#subSel').value;
  D.log.push({ d: t, m: mins, s: si === '' ? null : D.subjects[si].n });
  if (si !== '') D.subjects[+si].min += mins;
  if (mins >= 10) touchStreak(); // المكافآت لجلسات 10 دقايق فأكتر
  addScore(mins + (mins >= 10 ? 5 : 0)); // نقطة لكل دقيقة + 5 مكافأة
  renderSubjects(); renderStats();
}
function renderStats() {
  const t = todayStr(), l = D.log.filter(x => x.d === t);
  $('#s1').textContent = l.length;
  $('#s2').textContent = l.reduce((a, x) => a + x.m, 0);
  $('#s3').textContent = D.tasks.filter(x => x.d).length;
}

/* ===== الخطة الأسبوعية ===== */
$('#hours').oninput = () => $('#hv').textContent = $('#hours').value;
const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
const hue = i => `hsl(${(i * 47 + 150) % 360} 55% 50% / .16)`;
const fmt = m => m >= 60 ? `${Math.floor(m / 60)} س${m % 60 ? ' ' + (m % 60) + ' د' : ''}` : `${m} د`;

// جدول أسبوعي: الأصعب والأقرب امتحانًا ياخد وقت أكتر، والجمعة نص الوقت
function buildPlan(hours) {
  const n = D.subjects.length;
  const w = D.subjects.map(s => { const dl = daysLeft(s.e); return s.d * (dl === null ? 1 : dl < 0 ? 0.3 : 1 + 14 / Math.max(dl, 1)); });
  return DAYS.map((day, di) => {
    const total = hours * 60 * (day === 'الجمعة' ? 0.5 : 1);
    const ww = w.map((x, i) => x * (i === di % n ? 1.3 : 1)), sum = ww.reduce((a, b) => a + b, 0);
    const mins = ww.map(x => Math.max(10, Math.round(total * x / sum / 5) * 5));
    return { day, mins, total: mins.reduce((a, b) => a + b, 0), first: ww.indexOf(Math.max(...ww)) };
  });
}

function renderTable(plan) {
  const t = $('#ptab'); t.textContent = '';
  const head = el('tr', {}, el('th', { textContent: 'اليوم' }));
  D.subjects.forEach((s, i) => head.append(el('th', { textContent: s.n, style: `background:${hue(i)}` })));
  head.append(el('th', { textContent: 'ابدأ بـ' }), el('th', { textContent: 'الإجمالي' }));
  t.append(el('thead', {}, head));
  const body = el('tbody');
  plan.forEach(r => {
    const tr = el('tr', { className: r.day === 'الجمعة' ? 'fri' : '' }, el('th', { textContent: r.day }));
    r.mins.forEach((m, i) => tr.append(el('td', { style: `background:${hue(i)}` }, fmt(m), el('small', { textContent: `${Math.max(1, Math.round(m / D.set.f))} جلسة` }))));
    tr.append(el('td', { textContent: D.subjects[r.first].n }), el('td', { className: 'tot', textContent: fmt(r.total) }));
    body.append(tr);
  });
  t.append(body);
}

// نصايح محلية (بتشتغل حتى من غير ذكاء اصطناعي)
function localTips() {
  const age = users()[me].age, s = D.set, T = [];
  const hard = [...D.subjects].sort((a, b) => b.d - a.d)[0];
  const near = D.subjects.filter(x => daysLeft(x.e) >= 0).sort((a, b) => daysLeft(a.e) - daysLeft(b.e))[0];
  T.push(`ذاكر ${s.f} دقيقة وارتاح ${s.b} دقايق، وبعد كل 4 جلسات خد راحة ${s.l} دقيقة.`);
  if (hard) T.push(`ابدأ يومك بـ «${hard.n}» لأنها الأصعب، وإنت في أعلى تركيزك.`);
  if (near) { const d = daysLeft(near.e); T.push(d <= 7 ? `امتحان «${near.n}» بعد ${d} يوم: حل نماذج امتحانات سابقة وراجع أخطاءك.` : `امتحان «${near.n}» هو الأقرب (بعد ${d} يوم)، عشان كده واخد وقت أكبر في الجدول.`); }
  T.push('راجع اللي ذاكرته بعد يوم وبعد أسبوع، عشان يثبت في الذاكرة.');
  T.push(age < 12 ? 'خلّي الموبايل بعيد وقت المذاكرة، واطلب من أهلك يسألوك في اللي اتعلمته.' : 'اقفل إشعارات الموبايل وقت الجلسة، وحطه في أوضة تانية لو قدرت.');
  T.push(age < 18 ? 'نام 8 ساعات على الأقل، فالنوم بيثبّت المعلومات أكتر من السهر.' : 'نام كفاية واشرب مياه، فالتركيز بيقل مع الإرهاق.');
  T.push('الجمعة يوم خفيف: مراجعة سريعة وراحة، عشان تكمّل الأسبوع الجاي بحماس.');
  return T;
}

async function askAI(prompt, history = []) {
  if (!CONFIG.AI_ENDPOINT) return null;
  const subs = D.subjects.map(s => `${s.n} (${DIFF[s.d]}${s.e ? '، امتحان ' + s.e : ''})`).join('، ');
  const context = `عمر الطالب ${users()[me].age} سنة. المواد: ${subs || 'لسه ما ضافش مواد'}. نقاطه ${D.score}.`;
  const r = await fetch(CONFIG.AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, history, context }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'error');
  return j.text;
}

async function aiTips(h) {
  const info = D.subjects.map(s => `${s.n} (${DIFF[s.d]}${s.e ? '، امتحان ' + s.e : ''})`).join('، ');
  const t = await askAI(`اكتب 5 نصايح قصيرة ومحددة (سطر لكل نصيحة، بدون ترقيم ولا مقدمة) لخطة مذاكرة أسبوعية لمواد: ${info}. ${h} ساعات يوميًا وجلسة تركيز ${D.set.f} دقيقة.`);
  return t ? t.split('\n').map(x => x.replace(/^[\s\-*•\d.)]+/, '').trim()).filter(x => x.length > 5).slice(0, 6) : null;
}
$('#pg').onclick = async () => {
  const h = +$('#hours').value, msg = $('#pmsg');
  if (!D.subjects.length) { msg.textContent = 'ضيف موادك الأول من تبويب «موادي».'; return; }
  msg.textContent = 'جارٍ بناء خطتك…'; $('#pg').disabled = true;
  renderTable(buildPlan(h));
  $('#ptitle').textContent = 'خطة المذاكرة الأسبوعية';
  $('#psub').textContent = `${users()[me].name} · ${new Date().toLocaleDateString('ar-EG')} · ${h} ساعات يوميًا · جلسة ${D.set.f} دقيقة`;
  let tips = null; try { tips = await aiTips(h); } catch {}
  const ul = $('#ptips'); ul.textContent = '';
  (tips && tips.length ? tips : localTips()).forEach(t => ul.append(el('li', { textContent: t })));
  $('#printArea').hidden = false; $('#pdf').hidden = false; msg.textContent = ''; $('#pg').disabled = false;
};
// تحميل PDF: نافذة الطباعة بتعرض الجدول بس، واختار منها "حفظ كـ PDF"
$('#pdf').onclick = () => { const t = document.title; document.title = 'خطة-محراب'; window.print(); document.title = t; };

// أوقات المؤقت بيحددها الطالب
$('#csave').onclick = () => {
  const c = (id, lo, hi, d) => Math.min(hi, Math.max(lo, Math.round(+$(id).value) || d));
  D.set = { f: c('#cf', 5, 120, 25), b: c('#cb', 1, 30, 5), l: c('#cl', 5, 60, 15) };
  stopTimer(); save(); setupModes(); $('#lbl').textContent = 'تم حفظ أوقاتك ✅'; draw();
};

const chat = [];
const showChat = () => { $('#co').textContent = chat.map(m => (m.role === 'user' ? 'أنت: ' : 'محراب: ') + m.content).join('\n\n'); };
$('#cs').onclick = async () => {
  const q = $('#ci').value.trim(); if (!q) return;
  $('#ci').value = ''; $('#cs').disabled = true;
  const past = chat.slice();
  chat.push({ role: 'user', content: q }); showChat(); $('#co').textContent += '\n\nمحراب: …';
  try {
    const a = await askAI(q, past);
    chat.push({ role: 'assistant', content: a || 'المساعد الذكي محتاج ربط بالسيرفر.' });
  } catch (e) { chat.push({ role: 'assistant', content: e.message || 'تعذّر الاتصال بالمساعد.' }); }
  showChat(); $('#cs').disabled = false;
};
$('#ci').onkeydown = e => { if (e.key === 'Enter') $('#cs').click(); };

/* ===== المتصدرين ===== */
function renderBoard() {
  const l = $('#bl'); l.textContent = '';
  const all = users();
  Object.keys(all).map(u => ({ u, n: all[u].name, s: dataOf(u).score })).sort((a, b) => b.s - a.s).slice(0, 10)
    .forEach(r => l.append(el('li', { className: r.u === me ? 'me' : '' }, el('span', { className: 'grow', textContent: r.n }), el('b', { textContent: r.s + ' نقطة' }))));
}

/* ===== تشغيل ===== */
setMode('login');
const s = LS.get('mh_session', null);
if (s && users()[s]) start(s);