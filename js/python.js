// =====================================================================
//  python.js — the student's Python code, runnable in the browser (Pyodide)
// =====================================================================
import { toast } from './ui.js';

const SRC = 'python/case01_pool_boiling.py';
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
let original = '', py = null, loading = null;

// ---------------------------------------------------------- highlighter
const KW = new Set('import from as def return for in range if else elif while and or not True False None print len round'.split(' '));
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function highlight(code) {
  const re = /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b|\b([A-Za-z_]\w*)\b(\s*\()?/g;
  let out = '', last = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    if (m[1]) out += `<span class="py-c">${esc(m[1])}</span>`;
    else if (m[2]) out += `<span class="py-s">${esc(m[2])}</span>`;
    else if (m[3]) out += `<span class="py-n">${m[3]}</span>`;
    else {
      const w = m[4];
      out += KW.has(w) ? `<span class="py-k">${w}</span>` : m[5] ? `<span class="py-f">${w}</span>` : w;
      if (m[5]) out += esc(m[5]);
    }
    last = re.lastIndex;
  }
  return out + esc(code.slice(last)) + '\n';
}

// ---------------------------------------------------------- python runtime
function loadPython(status) {
  if (loading) return loading;
  loading = (async () => {
    status('تحميل بايثون داخل المتصفح… (أول مرة فقط، قد تستغرق دقيقة)');
    if (!window.loadPyodide) await new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = PYODIDE + 'pyodide.js';
      s.onload = ok; s.onerror = () => no(new Error('cdn')); document.head.appendChild(s);
    });
    py = await window.loadPyodide({ indexURL: PYODIDE });
    status('تحميل مكتبة الرسم matplotlib… (أول مرة فقط)');
    await py.loadPackage('matplotlib');
    await py.runPythonAsync('import matplotlib\nmatplotlib.use("Agg")\nimport matplotlib.pyplot\nimport warnings\nwarnings.filterwarnings("ignore")');
    return py;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

export async function renderPython(root) {
  if (root.dataset.ready) return;
  root.dataset.ready = 1;
  root.innerHTML = `
  <div class="rp-bar">
    <div>
      <h2>كود البايثون</h2>
      <p class="lead">الكود الذي حسبت به نتائج التقرير. اضغط «شغّل الكود» ليعمل هنا داخل المتصفح، ويمكنك تغيير الأرقام وتجربة النتيجة.</p>
    </div>
    <div class="rp-actions">
      <button class="btn ghost" data-go="report">اقرأ التقرير</button>
    </div>
  </div>
  <div class="py-layout">
    <section class="py-editor" aria-label="محرر الكود">
      <div class="py-head">
        <span class="py-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <b dir="ltr">case01_pool_boiling.py</b>
        <span class="py-tools">
          <button class="btn ghost" id="py-reset" title="إرجاع الكود الأصلي">الأصلي</button>
          <button class="btn ghost" id="py-copy">نسخ</button>
          <a class="btn ghost" href="${SRC}" download>تنزيل</a>
        </span>
      </div>
      <div class="py-run">
        <button class="btn primary big" id="py-go"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>شغّل الكود</button>
        <span class="py-status" id="py-status" role="status" aria-live="polite">بايثون يعمل داخل المتصفح — لا حاجة لتثبيت أي شيء.</span>
      </div>
      <div class="py-code" dir="ltr">
        <div class="py-gutter" aria-hidden="true"></div>
        <div class="py-area">
          <pre class="py-hl" aria-hidden="true"></pre>
          <textarea class="py-ta" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="كود البايثون"></textarea>
        </div>
      </div>
    </section>
    <section class="py-out" aria-label="نتيجة التشغيل">
      <div class="py-head"><b>المخرجات</b><small id="py-time"></small></div>
      <pre class="py-console" id="py-console" dir="ltr"><span class="py-ph">اضغط «شغّل الكود» لتظهر النتائج والجدول هنا.</span></pre>
      <div class="py-figs" id="py-figs"></div>
    </section>
  </div>`;

  const ta = root.querySelector('.py-ta'), hl = root.querySelector('.py-hl'), gut = root.querySelector('.py-gutter');
  const con = root.querySelector('#py-console'), figs = root.querySelector('#py-figs');
  const go = root.querySelector('#py-go'), st = root.querySelector('#py-status');
  const status = (t, kind) => { st.textContent = t; st.dataset.kind = kind || ''; };

  const paint = () => {
    hl.innerHTML = highlight(ta.value);
    const n = ta.value.split('\n').length;
    if (gut.childElementCount !== n) gut.innerHTML = Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join('');
  };
  ta.addEventListener('input', paint);
  ta.addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    '); }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
  });

  try {
    const r = await fetch(SRC); if (!r.ok) throw new Error(r.status);
    original = (await r.text()).replace(/\r\n/g, '\n');
  } catch (e) { original = '# تعذّر تحميل ملف الكود'; }
  ta.value = original; paint();

  root.querySelector('#py-reset').onclick = () => { ta.value = original; paint(); toast('رجع الكود الأصلي', 'info'); };
  root.querySelector('#py-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(ta.value); toast('نُسخ الكود', 'ok'); } catch (e) { ta.select(); }
  };

  async function run() {
    go.disabled = true;
    try {
      await loadPython(status);
      status('يعمل الآن…');
      let text = '';
      py.setStdout({ batched: s => { text += s + '\n'; } });
      py.setStderr({ batched: s => { text += s + '\n'; } });
      const t0 = performance.now();
      let err = '';
      try { await py.runPythonAsync(ta.value); }
      catch (e) { err = String(e.message || e).split('\n').filter(Boolean).slice(-3).join('\n'); }
      const ms = performance.now() - t0;
      const pngs = py.runPython(`
import io, base64, matplotlib.pyplot as _plt
_out = []
for _n in _plt.get_fignums():
    _b = io.BytesIO(); _plt.figure(_n).savefig(_b, format="png", dpi=110); _out.append(base64.b64encode(_b.getvalue()).decode())
_plt.close("all")
_out`).toJs();
      con.innerHTML = esc(text) + (err ? `<span class="py-err">${esc(err)}</span>` : '');
      figs.innerHTML = pngs.map((b, i) => `<figure><img src="data:image/png;base64,${b}" alt="الرسم البياني ${i + 1} الناتج من الكود"></figure>`).join('');
      root.querySelector('#py-time').textContent = `انتهى في ${(ms / 1000).toFixed(2)} ث`;
      status(err ? 'في الكود خطأ — اقرأ السطر الأحمر في المخرجات.' : 'تم التشغيل بنجاح ✓', err ? 'err' : 'ok');
    } catch (e) {
      status('تعذّر تحميل بايثون. تأكد من اتصالك بالإنترنت ثم حاول مرة أخرى.', 'err');
    } finally { go.disabled = false; }
  }
  go.onclick = run;
}
