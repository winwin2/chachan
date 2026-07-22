#!/usr/bin/env python3
"""
แคปภาพหน้าจอเว็บ ChaChan ทั้ง 3 ภาษา (คอม + มือถือ)
วิธีใช้:  python3 screenshot.py
ผลลัพธ์:  ไฟล์ .png ในโฟลเดอร์ screenshots/
"""
import subprocess, re, os, time, urllib.request, urllib.parse
from PIL import Image

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT   = 8765
BASE   = f'http://127.0.0.1:{PORT}'
ROOT   = os.path.dirname(os.path.abspath(__file__))
MOB_W, MOB_H = 390, 844      # ขนาดจอ iPhone 14/15
DESK_W, DESK_H = 1440, 900

# ปิดเคอร์เซอร์ปลอม + ตรึงแอนิเมชันไว้ที่สถานะสมบูรณ์ (แก้วชาเต็ม ตัวเลขนับครบ)
INJECT = """
<style>
.cursor-dot,.cursor-ring,#preloader,.pour,.splash{display:none!important}
.liquid-group{animation:none!important;transform:none!important}
.glass-svg{animation:none!important}
.reveal{opacity:1!important;transform:none!important}
</style>
<script>
window.requestAnimationFrame=function(){return 0};
(function(){
 var hh=+(new URLSearchParams(location.search).get('heroH')||0);
 function fin(){
  document.querySelectorAll('[data-count]').forEach(function(el){
   var d=+(el.dataset.decimal||0);
   el.textContent=parseFloat(el.dataset.count).toFixed(d)+(el.dataset.suffix||'');
  });
 }
 window.addEventListener('load',function(){
  if(hh) document.getElementById('hero').style.minHeight=hh+'px';
  setTimeout(function(){fin();document.title='H='+document.documentElement.scrollHeight;},900);
  setTimeout(fin,2500);
 });
})();
</script>
</body>"""

# หน้าเว็บกว้าง 390px จริง ต้องเรนเดอร์ผ่าน iframe เพราะ Chrome headless บังคับจอกว้างขั้นต่ำ 500px
FRAME = """<!DOCTYPE html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;background:#FFF4E2}iframe{display:block;border:0}</style></head><body>
<script>
var p=new URLSearchParams(location.search),w=+(p.get('w')||390),h=+(p.get('h')||844);
var f=document.createElement('iframe');f.src=p.get('src');f.setAttribute('scrolling','no');
f.style.width=w+'px';f.style.height=h+'px';document.body.appendChild(f);
f.addEventListener('load',function(){setTimeout(function(){
 try{document.title='H='+f.contentDocument.documentElement.scrollHeight}catch(e){document.title='ERR'}},2000)});
</script></body></html>"""

PAGES = [('index.html','_shot_th.html','th'),
         ('en/index.html','en/_shot_en.html','en'),
         ('zh/index.html','zh/_shot_zh.html','zh')]

os.chdir(ROOT)
srv = subprocess.Popen(['python3','-m','http.server',str(PORT),'--bind','127.0.0.1'],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(40):
        try: urllib.request.urlopen(BASE, timeout=1); break
        except Exception: time.sleep(.25)

    for src, tmp, _ in PAGES:
        open(tmp,'w',encoding='utf-8').write(open(src,encoding='utf-8').read().replace('</body>', INJECT))
    open('_frame.html','w',encoding='utf-8').write(FRAME)
    os.makedirs('screenshots', exist_ok=True)

    run = lambda a: subprocess.run([CHROME,'--headless=new','--disable-gpu','--hide-scrollbars',
                                    '--no-sandbox']+a, capture_output=True, text=True, timeout=200)

    def page_height(url, w, h):
        r = run(['--virtual-time-budget=9000', f'--window-size={w},{h}', '--dump-dom', url])
        m = re.search(r'<title>H=(\d+)</title>', r.stdout)
        return int(m.group(1)) if m else None

    def capture(url, out, w, h, scale=1, crop_w=None):
        run(['--virtual-time-budget=10000', f'--force-device-scale-factor={scale}',
             f'--window-size={w},{h}', f'--screenshot={out}', url])
        if crop_w:
            im = Image.open(out)
            im.crop((0,0,min(crop_w*scale, im.width), im.height)).save(out)
        return Image.open(out).size

    for _, tmp, lang in PAGES:
        d = f'{BASE}/{tmp}?heroH={DESK_H}'
        H = min(page_height(d, DESK_W, DESK_H) or 6500, 15000)
        a = capture(d, f'screenshots/desktop-{lang}-full.png', DESK_W, H, 1)
        b = capture(f'{BASE}/{tmp}', f'screenshots/desktop-{lang}-hero.png', DESK_W, DESK_H, 2)

        inner = urllib.parse.quote(f'{tmp}?heroH={MOB_H}', safe='')
        MH = min(page_height(f'{BASE}/_frame.html?src={inner}&w={MOB_W}&h={MOB_H}', 500, 900) or 9500, 15000)
        c = capture(f'{BASE}/_frame.html?src={inner}&w={MOB_W}&h={MH}',
                    f'screenshots/mobile-{lang}-full.png', 500, MH, 1, MOB_W)
        inner2 = urllib.parse.quote(tmp, safe='')
        d2 = capture(f'{BASE}/_frame.html?src={inner2}&w={MOB_W}&h={MOB_H}',
                     f'screenshots/mobile-{lang}-hero.png', 500, MOB_H, 2, MOB_W)
        print(f'{lang}: desktop{a} hero{b} | mobile{c} hero{d2}')
finally:
    srv.terminate()
    for _, tmp, _ in PAGES:
        if os.path.exists(tmp): os.remove(tmp)
    if os.path.exists('_frame.html'): os.remove('_frame.html')
print('เสร็จแล้ว — ดูภาพได้ในโฟลเดอร์ screenshots/')
