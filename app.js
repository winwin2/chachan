/* ═══════════════════════════════════════════════════════════════
   APP.JS — ตัวประกอบร่างเว็บ ChaChan
   ดึงข้อความจาก content.js มาวาดเป็นหน้าเว็บ
   ใช้ร่วมกันทุกหน้า (หน้าแรก + หน้าเมนูทั้งหมด) ทั้ง 3 ภาษา
   ═══════════════════════════════════════════════════════════════ */

// เลือกภาษาจาก <html lang=".."> — th / en / zh
const LANG    = (document.documentElement.lang || 'th').slice(0, 2);
const CONTENT = CONTENT_ALL[LANG] || CONTENT_ALL.th;
const BASE    = LANG === 'th' ? '' : '../';        // หน้า en/ และ zh/ อยู่ลึกลง 1 ชั้น

const $   = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
                          .replace(/>/g,'&gt;').replace(/"/g,'&quot;');

/* ───────── วาดคอนเทนต์หน้าแรก (ข้ามอัตโนมัติถ้าไม่มีส่วนนั้นในหน้า) ───────── */
const elTimeline = $('timeline');
if (elTimeline) elTimeline.innerHTML = CONTENT.timeline.map(t => `
  <div class="tl-item">
    <h4><span>${esc(t.tag)}</span>${esc(t.title)}</h4>
    <p>${esc(t.text)}</p>
  </div>`).join('');

const elNumbers = $('numbers');
if (elNumbers) elNumbers.innerHTML = CONTENT.stats.map(s => `
  <div class="num-cell">
    <b data-count="${s.value}"${s.decimal ? ` data-decimal="${s.decimal}"` : ''}${s.suffix ? ` data-suffix="${esc(s.suffix)}"` : ''}>0</b>
    <span>${esc(s.label)}</span>
  </div>`).join('');

const elMenu = $('menu-grid');
if (elMenu) elMenu.innerHTML = CONTENT.menu.map(m => `
  <div class="menu-card reveal">
    ${m.img ? `<img class="shot" src="${BASE}img/drinks/${esc(m.img)}.jpg" alt="${esc(m.name)}" loading="lazy" width="820" height="820">`
            : `<svg class="cup-mini" viewBox="0 0 24 24"><use href="#i-cup" color="#47261A"/></svg>`}
    <span class="tag">${esc(m.tag)}</span>
    <h3>${esc(m.name)} <span class="price">${esc(m.price)}</span></h3>
    <p>${esc(m.desc)}</p>
  </div>`).join('');

const elNote = $('menu-note-text');
if (elNote) elNote.textContent = CONTENT.menuNote;

const elBranch = $('branch-grid');
if (elBranch) elBranch.innerHTML = CONTENT.branches.map(b => `
  <div class="branch-card reveal">
    <div class="pin-badge"><svg viewBox="0 0 24 24"><use href="#i-pin" color="#FFFDF6"/></svg></div>
    <h3>${esc(b.name)}</h3>
    <p>${esc(b.desc)}</p>
    <span class="hours">${esc(b.hours)}</span>
    <div class="order-row">${(b.links || []).map(l => `
      <a class="btn green small" href="${esc(l.url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><use href="#i-scooter" color="#fff"/></svg>${esc(l.label)}</a>`).join('')}
    </div>
  </div>`).join('');

/* ───────── หน้าเมนูทั้งหมด (menu.html) ───────── */
const elFull = $('full-menu');
if (elFull && typeof FULL_MENU !== 'undefined') elFull.innerHTML = FULL_MENU.map(block => `
  <section class="cat-block reveal">
    <div class="cat-title">
      <h2>${esc(block.cat[LANG] || block.cat.th)}</h2>
      <span class="count">${block.items.length}</span>
    </div>
    <div class="dish-grid">
      ${block.items.map(it => `
        <article class="dish">
          ${it.img ? `<img class="shot" src="${BASE}img/drinks/${esc(it.img)}.jpg" alt="${esc(it[LANG] || it.th)}" loading="lazy" width="820" height="820">`
                   : `<div class="ph"><svg viewBox="0 0 24 24"><use href="#i-cup" color="#47261A"/></svg></div>`}
          <div class="row">
            <h3>${esc(it[LANG] || it.th)}</h3>
            <span class="price">${esc(it.price)}</span>
          </div>
        </article>`).join('')}
    </div>
  </section>`).join('');

/* ───────── หน้าจอโหลด ───────── */
const pre = $('preloader');
if (pre) window.addEventListener('load', () => setTimeout(() => pre.classList.add('done'), 1300));

/* ───────── แถบข้อความวิ่ง (ทำสำเนาให้วนต่อเนื่องไม่มีรอยต่อ) ───────── */
const track = $('marquee-track');
if (track) track.innerHTML += track.innerHTML;

/* ───────── เคอร์เซอร์แบบกำหนดเอง ───────── */
const dot = document.querySelector('.cursor-dot'), ring = document.querySelector('.cursor-ring');
if (dot && ring) {
  let mx = 0, my = 0, rx = 0, ry = 0;
  window.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%)`;
  });
  (function follow() {
    rx += (mx - rx) * .14; ry += (my - ry) * .14;
    ring.style.transform = `translate(${rx}px,${ry}px) translate(-50%,-50%)`;
    requestAnimationFrame(follow);
  })();
  document.querySelectorAll('a,button,.menu-card,.craft-card,.branch-card,.num-cell,.dish')
    .forEach(el => {
      el.addEventListener('mouseenter', () => ring.classList.add('hovering'));
      el.addEventListener('mouseleave', () => ring.classList.remove('hovering'));
    });
}

/* ───────── แถบเมนูด้านบน + แถบความคืบหน้า ───────── */
const nav = $('nav'), bar = $('progress');
window.addEventListener('scroll', () => {
  if (nav) nav.classList.toggle('scrolled', scrollY > 40);
  if (bar) {
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = (h > 0 ? scrollY / h * 100 : 0) + '%';
  }
}, { passive: true });

/* ───────── ค่อย ๆ ปรากฏตอนเลื่อนถึง ───────── */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .15 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

/* ───────── ตัวเลขนับขึ้น ───────── */
const cio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  cio.unobserve(e.target);
  const el = e.target, target = parseFloat(el.dataset.count), dec = +(el.dataset.decimal || 0);
  const t0 = performance.now(), dur = 1600;
  (function tick(t) {
    const p = Math.min((t - t0) / dur, 1), ease = 1 - Math.pow(1 - p, 3);
    el.textContent = (target * ease).toFixed(dec) + (el.dataset.suffix || '');
    if (p < 1) requestAnimationFrame(tick);
  })(t0);
}), { threshold: .6 });
document.querySelectorAll('[data-count]').forEach(el => cio.observe(el));

/* ───────── แก้วชาขยับตามเมาส์ ───────── */
const glass = document.querySelector('.glass-svg'), hero = $('hero');
if (glass && hero) hero.addEventListener('mousemove', e => {
  const x = (e.clientX / innerWidth - .5) * 14, y = (e.clientY / innerHeight - .5) * 10;
  glass.style.translate = `${x}px ${y}px`;
});

/* ───────── เมนูแฮมเบอร์เกอร์บนมือถือ ───────── */
const burger    = document.querySelector('.nav-burger');
const navLinks  = document.querySelector('.nav-links');
const navRight  = document.querySelector('.nav-right');
const langSwitch= document.querySelector('.lang-switch');
const navCta    = document.querySelector('.nav-cta');

if (burger && nav) {
  burger.addEventListener('click', () => nav.classList.toggle('menu-open'));
  // ปิดเมนูเมื่อคลิกลิงก์ใด ๆ ในเมนู (ใช้ delegation ครอบคลุมปุ่มที่ย้ายเข้ามาด้วย)
  navLinks.addEventListener('click', e => { if (e.target.closest('a')) nav.classList.remove('menu-open'); });
  window.addEventListener('scroll', () => nav.classList.remove('menu-open'), { passive: true });

  // มือถือ: ย้ายปุ่มภาษา + สั่งเลย เข้าไปในเมนู dropdown · เดสก์ท็อป: ย้ายกลับแถบบน
  const mq = window.matchMedia('(max-width:760px)');
  const placeNav = m => {
    if (!langSwitch || !navCta) return;
    if (m.matches) { navLinks.appendChild(langSwitch); navLinks.appendChild(navCta); }
    else { navRight.appendChild(langSwitch); navRight.appendChild(navCta); }
  };
  placeNav(mq);
  mq.addEventListener('change', placeNav);
}


/* ───────── แถบแกลเลอรีรูป (เลื่อนอัตโนมัติ) ───────── */
const galEl = document.querySelector('.gal-track');
if (galEl && typeof GALLERY !== 'undefined') {
  const one = GALLERY.map(g =>
    `<figure class="gal-item"><img src="${BASE}img/drinks/${esc(g)}.jpg" alt="ChaChan" loading="lazy" width="820" height="820"></figure>`
  ).join('');
  galEl.innerHTML = one + one;         // ทำสำเนาเพื่อให้เลื่อนวนต่อเนื่องไม่มีรอยต่อ
}
