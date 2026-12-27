// =====================================================================
//  admin.js — the presenter's panel: ready results for the open step,
//  dropped into the fields by dragging or tapping. Opens with a passcode.
//  (The page is static, so the passcode keeps visitors out of the panel;
//  it is not meant to protect secrets. Only its hash is stored here.)
// =====================================================================
import { $, $$, h, modal, toast, icon } from './ui.js';
import { audio } from './audio.js';
import { W, csfFromPoint } from './physics.js';
import { saveSession } from './config.js';

const SALT = 'fawaran-presenter', ROUNDS = 200000, KEY = 'fawaran-presenter-open';
const HASHES = ['204992e9f8e941509dcfd47965498c69866b54c149df586a3c13e5197e74d0e8', '0a3273b1e1b13c207eba1248fde9e92b43d336809ef197fab57fac6f5576cf0c', '6765262f0e767124d00dcb54af8acd1de3887f416d8a4bc53c077a8bbca4e155'];
// the points of the Python study (5–20 °C, step 1.5), then spares for a surface with a lower limit
const PLAN = [5, 6.5, 8, 9.5, 11, 12.5, 14, 15.5, 17, 18.5, 20], SPARE = [3, 4, 7, 10, 13, 16];
const num = (v, p = 5) => String(+v.toPrecision(p));

async function passOk(text) {
  const enc = new TextEncoder(), clean = text.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s+/g, '').toUpperCase();
  const key = await crypto.subtle.importKey('raw', enc.encode(clean), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(SALT), iterations: ROUNDS }, key, 256);
  return HASHES.includes([...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join(''));
}

export class Presenter {
  constructor(app) {
    this.app = app; this.el = null; this.sig = ''; this.dragging = false; this.job = null;
    this.unlocked = sessionStorage.getItem(KEY) === '1';
    $('#fab-admin').onclick = () => { audio.click(); this.ask(() => this.toggle()); };
    setInterval(() => this.tick(), 200);
  }

  // ------------------------------------------------------------ passcode
  ask(then, onCancel) {
    if (this.unlocked) { then(); return; }
    modal(`<h2>لوحة العرض</h2><p>هذه اللوحة خاصة بمقدّم المشروع. اكتب الرمز لفتحها.</p>
      <div class="row"><div class="field grow"><label for="ad-pass">الرمز</label><input id="ad-pass" type="password" autocomplete="off" style="direction:ltr;text-align:left"></div></div>
      <p id="ad-msg" role="alert" style="color:#ff8a8f;min-height:1.9em"></p>
      <div class="row" style="margin-top:4px"><button class="btn primary" id="ad-ok">افتح اللوحة</button><button class="btn ghost" id="ad-no">إلغاء</button></div>`, {
      dismiss: false,
      onMount: (c, close) => {
        const inp = $('#ad-pass', c), ok = $('#ad-ok', c), msg = $('#ad-msg', c);
        const go = async () => {
          if (ok.disabled) return;
          ok.disabled = true; msg.textContent = '';
          let good = false;
          try { good = await passOk(inp.value); } catch (e) { msg.textContent = 'افتح الموقع عبر https لتعمل اللوحة.'; ok.disabled = false; return; }
          if (good) { this.unlocked = true; sessionStorage.setItem(KEY, '1'); close(); audio.ok(); then(); return; }
          audio.bad(); msg.textContent = 'الرمز غير صحيح.'; inp.classList.add('bad'); inp.select();
          setTimeout(() => { ok.disabled = false; }, 1200);          // slows down guessing
        };
        ok.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
        $('#ad-no', c).onclick = () => { close(); onCancel && onCancel(); };
      },
    });
  }
  lock() { this.unlocked = false; this.job = null; sessionStorage.removeItem(KEY); this.hide(); toast('أُقفلت لوحة العرض', 'info'); }

  // --------------------------------------------------------------- panel
  toggle() { if (this.el) this.hide(); else this.show(); }
  hide() { this.el && this.el.remove(); this.el = null; $('#fab-admin').classList.remove('on'); }
  show() {
    if (this.el) return;
    this.body = h('div', { class: 'ad-body' });
    const btn = (ic, label, fn) => h('button', { class: 'ad-ib', 'aria-label': label, title: label, html: icon(ic), onclick: fn });
    this.head = h('div', { class: 'ad-head' }, h('b', {}, 'لوحة الحسابات'), btn('lock', 'إقفال اللوحة', () => this.lock()), btn('close', 'إخفاء اللوحة', () => this.hide()));
    this.el = h('aside', { class: 'admin', 'aria-label': 'لوحة الحسابات' }, this.head, this.body);
    document.body.append(this.el); this.sig = ''; $('#fab-admin').classList.add('on');
    this._movable(); this.tick();
  }
  _movable() {
    this.head.onpointerdown = e => {
      if (e.target.closest('button')) return;
      const r = this.el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      this.head.setPointerCapture(e.pointerId);
      this.head.onpointermove = m => {
        const x = Math.min(Math.max(m.clientX - dx, 4), innerWidth - r.width - 4), y = Math.min(Math.max(m.clientY - dy, 4), innerHeight - 60);
        Object.assign(this.el.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
      };
      this.head.onpointerup = this.head.onpointercancel = () => { this.head.onpointermove = null; };
    };
  }

  // ------------------------------------------- results for the open step
  collect() {
    const { lab, view } = this.app, s = lab.s, A0 = s && Math.PI * s.D ** 2 / 4;
    const has = k => $(`#view-${view} [data-calc="${k}"]`);
    if (!s) return { title: 'ابدأ جلسة أولاً', items: [] };
    if (view === 'lab') {
      if (has('A')) return { title: 'مساحة السطح', items: [{ k: 'A', l: 'A', v: num(A0), u: 'm²', how: `π × ${s.D}² ÷ 4` }] };
      if (has('Tsat')) return { title: 'درجة التشبع', items: [{ k: 'Tsat', l: 'Tsat', v: (100 + s.tcBias).toFixed(1), u: '°C', how: 'اقرأها من شاشة Tw', rtl: true }] };
      const r = lab.stepId === 'measure' && s.readings.find(x => !x.ok), A = s.A_student || A0;
      if (r && has('dTe')) {
        const t = lab._truth(r), d = num(t.dTe, 4), P = num(t.P), q = num(t.q), hh = num(t.h);
        return { title: `القراءة ${r.n}`, items: [
          { k: 'dTe', l: 'ΔTe', v: d, u: '°C', how: `${r.Ts} − ${r.Tsat}` },
          { k: 'P', l: 'P', v: P, u: 'W', how: `${r.V} × ${r.I}` },
          { k: 'q', l: 'q″', v: q, u: 'kW/m²', how: `${P} ÷ ${num(A * 1000)}` },
          { k: 'h', l: 'h', v: hh, u: 'W/m²·K', how: `${q} × 1000 ÷ ${d}` }] };
      }
      if (lab.stepId === 'measure') {
        const done = lab._okReadings().map(x => x.Ts - s.tsatRecorded), open = v => v < lab.model.dteCHF - 0.4 && !done.some(d => Math.abs(d - v) < 0.4);
        const next = PLAN.find(open) || (done.length < 10 ? SPARE.find(open) : undefined);
        return { title: 'القراءات', items: [], next, wait: !!this.job, note: next ? 'يضبط ΔTe وينتظر الاستقرار ويسجّل، ثم تظهر الحسابات هنا.' : 'اكتملت القراءات. اضغط «إنهاء القياسات».' };
      }
      const ru = lab.st.runaway;
      if (has('qmax') && ru) return { title: 'الفيض الحرج', items: [{ k: 'qmax', l: 'q″max', v: num(ru.V * ru.I / A / 1000), u: 'kW/m²', how: `${ru.V} × ${ru.I} ÷ ${num(A * 1000)}` }] };
      if (lab.stepId === 'chf') {
        const Pm = Math.floor(lab.model.qmax * lab.model.A);
        return { title: 'الفيض الحرج', items: [], power: lab.st.Pset < Pm - 0.5 && !lab.st.onFilm && !lab.st.tripped ? Pm : 0, note: `الحد عند ${Pm} W. انتظر الاستقرار ثم اضغط «+1 W» لتحدث القفزة.` };
      }
    }
    if (view === 'analysis' && has('csf0')) {
      const r = s.readings.filter(x => x.ok && x.regime === 'nb' && x.student)[+$('#csf-pick').value]; if (!r) return { title: 'Csf', items: [] };
      const T1 = W.muL * W.hfg, T2 = Math.sqrt(W.g * (W.rhoL - W.rhoV) / W.sigma), q = r.student.q * 1000, d = r.student.dTe, X = Math.cbrt(q / (T1 * T2));
      return { title: `ثابت السطح، القراءة ${r.n}`, items: [
        { k: 'csf0', l: 'T₁', v: num(T1), u: '', how: `${W.muL} × ${W.hfg}` },
        { k: 'csf1', l: 'T₂', v: num(T2), u: '', how: `√(${W.g} × ${num(W.rhoL - W.rhoV, 7)} ÷ ${W.sigma})` },
        { k: 'csf2', l: 'X', v: num(X), u: '', how: `∛(${num(q, 6)} ÷ (${num(T1, 4)} × ${num(T2, 4)}))` },
        { k: 'csf3', l: 'Csf', v: num(csfFromPoint(d, q), 4), u: '', how: `${W.cpL} × ${d} ÷ (${W.hfg} × ${W.PrL} × ${num(X)})` }] };
    }
    return { title: 'لا توجد حسابات هنا', items: [], note: 'تظهر النتائج هنا عندما تصل إلى خطوة فيها حساب.' };
  }

  tick() {
    if (!this.unlocked) return;
    const v = this.app.view;
    document.body.classList.toggle('admin-off', v !== 'lab' && v !== 'analysis');
    if (this.job) this._work();
    if (!this.el || this.dragging) return;
    const c = this.collect(), sig = JSON.stringify(c);
    if (sig === this.sig) return;
    this.sig = sig; this._draw(c);
  }
  _draw(c) {
    const b = this.body; b.innerHTML = '';
    b.append(h('div', { class: 'ad-title' }, c.title));
    if (c.items.length) {
      const list = h('div', { class: 'ad-list' });
      c.items.forEach(it => {
        const el = h('button', { class: 'ad-val', 'data-k': it.k, title: 'اسحب القيمة إلى الخانة، أو اضغطها' },
          h('span', { class: 'ad-l' }, it.l), h('b', {}, it.v), h('i', {}, it.u), h('small', { dir: it.rtl ? 'rtl' : 'ltr' }, it.how));
        this._drag(el, it); list.append(el);
      });
      b.append(list, h('button', { class: 'btn primary ad-all', onclick: () => this.fillAll(c.items) }, c.items.length > 1 ? 'املأ الكل وتحقق' : 'ضعها وتحقق'));
    }
    if (c.next) b.append(h('button', { class: 'btn primary ad-all', disabled: c.wait, onclick: () => this.nextReading(c.next) }, c.wait ? 'تستقر القراءة…' : `القراءة التالية: \u2066${c.next} °C\u2069`));
    if (c.power) b.append(h('button', { class: 'btn primary ad-all', onclick: () => { this.app.lab._setP(c.power); audio.tick(); } }, `اضبط القدرة على \u2066${c.power} W\u2069`));
    if (c.note) b.append(h('p', { class: 'ad-note' }, c.note));
  }

  // ------------------------------------------------- putting values in
  put(input, v) {
    input.value = v; input.classList.remove('bad');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const s = this.app.lab.s; if (s && !s.assisted) { s.assisted = true; saveSession(s); }
  }
  field(k) { return $(`#view-${this.app.view} [data-calc="${k}"]`); }
  fillAll(items) {
    items.forEach(it => { const f = this.field(it.k); f && this.put(f, it.v); });
    // the readings card has one check button; the Csf steps have one each
    const done = new Set();
    items.forEach(it => { const f = this.field(it.k), b = f && f.closest('.calc-step, #sc-actions')?.querySelector('[data-check]'); if (b && !done.has(b)) { done.add(b); b.click(); } });
  }
  _drag(el, it) {
    el.onpointerdown = e => {
      if (e.button) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const x0 = e.clientX, y0 = e.clientY; let ghost = null, over = null;
      const mark = f => { if (over !== f) { over && over.classList.remove('ad-over'); over = f; f && f.classList.add('ad-over'); } };
      const end = drop => {
        el.onpointermove = el.onpointerup = el.onpointercancel = null; this.dragging = false;
        const f = over; mark(null); $$('.ad-target').forEach(t => t.classList.remove('ad-target'));
        if (!ghost) { if (drop) { const t = this.field(it.k); if (t) { this.put(t, it.v); audio.tick(); } } return; }
        ghost.remove(); if (drop && f) { this.put(f, it.v); audio.tick(); }
      };
      el.onpointermove = m => {
        if (!ghost) {
          if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
          this.dragging = true; ghost = h('div', { class: 'ad-ghost' }, it.v); document.body.append(ghost);
          const t = this.field(it.k); t && t.classList.add('ad-target');
        }
        ghost.style.transform = `translate(${m.clientX}px, ${m.clientY}px) translate(-50%, -120%)`;
        const hit = document.elementFromPoint(m.clientX, m.clientY);
        mark(hit?.closest('[data-calc]') || hit?.closest('.cfield, .field-ctl, .calc-step')?.querySelector('[data-calc]') || null);
      };
      el.onpointerup = () => end(true); el.onpointercancel = () => end(false);
    };
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const t = this.field(it.k); t && this.put(t, it.v); } };
  }

  // --------------------------- set ΔTe, wait for a steady reading, record
  nextReading(v) { this.job = { v, t: performance.now() }; this.app.lab._applySet(v); this.tick(); }
  _work() {
    const { lab } = this.app, st = lab.st, j = this.job, now = performance.now();
    if (this.app.view !== 'lab' || lab.stepId !== 'measure' || lab.s.readings.some(r => !r.ok) || now - j.t > 25000) { this.job = null; return; }
    if (now - j.t < 400 || !st.steady) return;
    this.job = null;
    if (Math.abs(st.set - lab.s.tsatRecorded - j.v) < 0.05) lab._record();
  }
}
