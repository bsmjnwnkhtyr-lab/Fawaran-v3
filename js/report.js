// =====================================================================
//  report.js — the student's report, shown as a sheet of paper
// =====================================================================
import { $$ } from './ui.js';

const FILES = { pdf: 'report/report_anas_almisawi.pdf', docx: 'report/report_anas_almisawi.docx' };

export async function renderReport(root) {
  if (root.dataset.ready) return;
  root.dataset.ready = 1;
  root.innerHTML = `
  <div class="rp-bar">
    <div>
      <h2>تقريري</h2>
      <p class="lead">تقرير الحالة رقم (1) كما سلّمته — يمكنك قراءته هنا أو تنزيله.</p>
    </div>
    <div class="rp-actions">
      <a class="btn primary" href="${FILES.pdf}" download>تنزيل PDF</a>
      <a class="btn ghost" href="${FILES.docx}" download>تنزيل Word</a>
      <button class="btn ghost" data-go="python">تشغيل كود البايثون</button>
    </div>
  </div>
  <div class="rp-layout">
    <nav class="rp-toc" aria-label="أقسام التقرير"></nav>
    <article class="rp-paper" id="rp-paper"><p class="rp-wait">جارٍ تحميل التقرير…</p></article>
  </div>`;
  const paper = root.querySelector('#rp-paper');
  try {
    const res = await fetch('report/report.html');
    if (!res.ok) throw new Error(res.status);
    paper.innerHTML = await res.text();
  } catch (e) {
    paper.innerHTML = `<p class="rp-wait">تعذّر تحميل التقرير. <a href="${FILES.pdf}">افتح نسخة PDF</a>.</p>`;
    return;
  }
  // table of contents from the section headings
  const toc = root.querySelector('.rp-toc');
  const hs = $$('.rp-h3', paper);
  hs.forEach((h, i) => {
    h.id = 'rp-s' + i;
    const b = document.createElement('button');
    b.innerHTML = `<span>${h.querySelector('.rp-n')?.textContent || ''}</span>${h.textContent.replace(/^\d+/, '').replace(/\s*\(.*\)\s*$/, '')}`;
    b.onclick = () => h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toc.appendChild(b);
  });
  const page = root.closest('.page');
  const spy = () => {
    let on = 0;
    hs.forEach((h, i) => { if (h.getBoundingClientRect().top < 160) on = i; });
    toc.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === on));
  };
  page.addEventListener('scroll', spy, { passive: true }); spy();
}
