// เลือกภาษาจาก <html lang=".."> — th / en / zh
const CONTENT = CONTENT_ALL[(document.documentElement.lang||'th').slice(0,2)] || CONTENT_ALL.th;
// ---------- render content from content.js ----------
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

document.getElementById('timeline').innerHTML=CONTENT.timeline.map(t=>`
  <div class="tl-item">
    <h4><span>${esc(t.tag)}</span>${esc(t.title)}</h4>
    <p>${esc(t.text)}</p>
  </div>`).join('');

document.getElementById('numbers').innerHTML=CONTENT.stats.map(s=>`
  <div class="num-cell">
    <b data-count="${s.value}"${s.decimal?` data-decimal="${s.decimal}"`:''}${s.suffix?` data-suffix="${esc(s.suffix)}"`:''}>0</b>
    <span>${esc(s.label)}</span>
  </div>`).join('');

document.getElementById('menu-grid').innerHTML=CONTENT.menu.map(m=>`
  <div class="menu-card reveal">
    <svg class="cup-mini" viewBox="0 0 24 24"><use href="#i-cup" color="#47261A"/></svg>
    <span class="tag">${esc(m.tag)}</span>
    <h3>${esc(m.name)} <span class="price">${esc(m.price)}</span></h3>
    <p>${esc(m.desc)}</p>
  </div>`).join('');
document.getElementById('menu-note-text').textContent=CONTENT.menuNote;

document.getElementById('branch-grid').innerHTML=CONTENT.branches.map(b=>`
  <div class="branch-card reveal">
    <div class="pin-badge"><svg viewBox="0 0 24 24"><use href="#i-pin" color="#FFFDF6"/></svg></div>
    <h3>${esc(b.name)}</h3>
    <p>${esc(b.desc)}</p>
    <span class="hours">${esc(b.hours)}</span>
    <div class="order-row">${(b.links||[]).map(l=>`
      <a class="btn green small" href="${esc(l.url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><use href="#i-scooter" color="#fff"/></svg>${esc(l.label)}</a>`).join('')}
    </div>
  </div>`).join('');

// ---------- preloader ----------
window.addEventListener('load',()=>{
  setTimeout(()=>document.getElementById('preloader').classList.add('done'),1300);
});

// ---------- duplicate marquee for seamless loop ----------
const track=document.getElementById('marquee-track');
track.innerHTML+=track.innerHTML;

// ---------- custom cursor ----------
const dot=document.querySelector('.cursor-dot'),ring=document.querySelector('.cursor-ring');
let mx=0,my=0,rx=0,ry=0;
window.addEventListener('mousemove',e=>{mx=e.clientX;my=e.clientY;
  dot.style.transform=`translate(${mx}px,${my}px) translate(-50%,-50%)`;});
(function follow(){rx+=(mx-rx)*.14;ry+=(my-ry)*.14;
  ring.style.transform=`translate(${rx}px,${ry}px) translate(-50%,-50%)`;requestAnimationFrame(follow);})();
document.querySelectorAll('a,button,.menu-card,.craft-card,.branch-card,.num-cell').forEach(el=>{
  el.addEventListener('mouseenter',()=>ring.classList.add('hovering'));
  el.addEventListener('mouseleave',()=>ring.classList.remove('hovering'));
});

// ---------- nav + progress ----------
const nav=document.getElementById('nav'),bar=document.getElementById('progress');
window.addEventListener('scroll',()=>{
  nav.classList.toggle('scrolled',scrollY>40);
  const h=document.documentElement.scrollHeight-innerHeight;
  bar.style.width=(scrollY/h*100)+'%';
},{passive:true});

// ---------- reveal on scroll ----------
const io=new IntersectionObserver(es=>es.forEach(e=>{
  if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}
}),{threshold:.15});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));

// ---------- count-up numbers ----------
const cio=new IntersectionObserver(es=>es.forEach(e=>{
  if(!e.isIntersecting)return;cio.unobserve(e.target);
  const el=e.target,target=parseFloat(el.dataset.count),dec=+(el.dataset.decimal||0);
  const t0=performance.now(),dur=1600;
  (function tick(t){
    const p=Math.min((t-t0)/dur,1),ease=1-Math.pow(1-p,3);
    el.textContent=(target*ease).toFixed(dec)+(el.dataset.suffix||'');
    if(p<1)requestAnimationFrame(tick);
  })(t0);
}),{threshold:.6});
document.querySelectorAll('[data-count]').forEach(el=>cio.observe(el));

// ---------- hero parallax on mouse ----------
const glass=document.querySelector('.glass-svg'),hero=document.getElementById('hero');
hero.addEventListener('mousemove',e=>{
  const x=(e.clientX/innerWidth-.5)*14,y=(e.clientY/innerHeight-.5)*10;
  glass.style.translate=`${x}px ${y}px`;
});

// ---------- mobile hamburger menu ----------
const burger=document.querySelector('.nav-burger');
if(burger){
  burger.addEventListener('click',()=>nav.classList.toggle('menu-open'));
  document.querySelectorAll('.nav-links a').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('menu-open')));
  window.addEventListener('scroll',()=>nav.classList.remove('menu-open'),{passive:true});
}
