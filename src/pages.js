// HTML cho trang tìm kiếm công khai và script nhúng (trang quản lý ở admin.js)

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// CSS + logic widget dùng chung cho trang tìm kiếm và embed.js
const WIDGET_CSS = `
.avh{--rose:#963E52;--pink:#EC8098;--blush:#F4CDD4;--cream:#FCF6F1;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#3b2a2f;max-width:420px;margin:0 auto;box-sizing:border-box}
.avh *{box-sizing:border-box}
.avh-box{background:var(--cream);border:1px solid var(--blush);border-radius:18px;padding:16px}
.avh-title{margin:0 0 10px;font-size:15px;font-weight:700;color:var(--rose);text-align:center}
.avh-form{display:flex;gap:8px}
.avh-in{flex:1;min-width:0;font-size:22px;letter-spacing:.35em;text-align:center;padding:10px 8px;border:2px solid var(--blush);border-radius:12px;background:#fff;color:var(--rose);font-weight:700;outline:none}
.avh-in:focus{border-color:var(--pink)}
.avh-btn{border:0;border-radius:12px;padding:0 16px;background:var(--pink);color:#fff;font-weight:700;font-size:15px;cursor:pointer}
.avh-btn:disabled{opacity:.6}
.avh-msg{margin-top:10px;font-size:14px;text-align:center;min-height:1em}
.avh-card{margin-top:12px;background:#fff;border-radius:14px;padding:14px;border:1px solid var(--blush);display:none}
.avh-card.on{display:block;animation:avhIn .25s ease-out}
@keyframes avhIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.avh-code{display:inline-block;font-size:12px;font-weight:700;color:#fff;background:var(--rose);border-radius:999px;padding:3px 10px}
.avh-name{margin:8px 0 12px;font-size:17px;font-weight:700;line-height:1.35}
.avh-buy{display:block;text-align:center;text-decoration:none;background:var(--rose);color:#fff;font-weight:700;border-radius:12px;padding:12px}
`;

const WIDGET_HTML = `<div class="avh"><div class="avh-box">
<p class="avh-title">Nhập mã sản phẩm trong video</p>
<form class="avh-form"><input class="avh-in" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="0000" aria-label="Mã 4 số"><button class="avh-btn" type="submit">Tìm</button></form>
<div class="avh-msg" role="status"></div>
<div class="avh-card"><span class="avh-code"></span><div class="avh-name"></div><a class="avh-buy" target="_blank" rel="noopener">Mua ngay</a></div>
</div></div>`;

// hàm khởi tạo widget (chuỗi để nhúng vào cả 2 nơi)
const WIDGET_JS = (api, redirect = false) => `function avhInit(root){
  var f=root.querySelector('.avh-form'),i=root.querySelector('.avh-in'),b=root.querySelector('.avh-btn'),
      msg=root.querySelector('.avh-msg'),card=root.querySelector('.avh-card');
  i.addEventListener('input',function(){i.value=i.value.replace(/\\D/g,'').slice(0,4)});
  function go(code){
    card.classList.remove('on');
    if(!/^\\d{4}$/.test(code)){msg.textContent='Mã gồm 4 chữ số nhé';return}
    b.disabled=true;msg.textContent='Đang tìm…';
    fetch(${JSON.stringify(api)}+'/api/search?code='+code).then(function(r){return r.json()}).then(function(d){
      if(!d.found){msg.textContent='Không tìm thấy mã '+code+'. Bạn kiểm tra lại mã trong video nhé!';return}
      msg.textContent='';
      card.querySelector('.avh-code').textContent='Mã '+d.code;
      card.querySelector('.avh-name').textContent=d.name||('Sản phẩm '+d.code);
      card.querySelector('.avh-buy').href=d.link;
      card.classList.add('on');
      ${redirect ? "msg.textContent='Đang chuyển sang Shopee…';setTimeout(function(){location.href=d.link},700);" : ''}
    }).catch(function(){msg.textContent='Lỗi kết nối, thử lại sau nhé'}).then(function(){b.disabled=false});
  }
  f.addEventListener('submit',function(e){e.preventDefault();go(i.value.trim())});
  var q=(location.search.match(/[?&]code=(\\d{4})/)||[])[1];if(q){i.value=q;go(q)}
}`;

// Danh sách "vừa đăng" chỉ có trên trang tra mã (không có trong embed.js)
const RECENT_CSS = `
.rc{max-width:420px;margin:22px auto 0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#3b2a2f}
.rc h2{font-size:14px;font-weight:700;color:#963E52;margin:0 0 10px 4px;display:flex;align-items:center;gap:8px}
.rc h2 span{font-weight:500;color:#a8939a;font-size:12px}
.rc-list{display:grid;gap:10px}
.rc-it{display:flex;gap:12px;background:#fff;border:1px solid #F4CDD4;border-radius:14px;overflow:hidden;text-decoration:none;color:inherit;transition:transform .12s,box-shadow .12s}
.rc-it:active{transform:scale(.985)}.rc-it:hover{box-shadow:0 4px 14px rgba(150,62,82,.12)}
.rc-img{width:92px;height:92px;flex:none;background:#FCF6F1 center/cover no-repeat;display:grid;place-items:center;color:#d9a5b1;font-weight:700;font-size:15px}
.rc-b{flex:1;min-width:0;padding:10px 12px 10px 0;display:flex;flex-direction:column;justify-content:space-between}
.rc-n{font-size:14px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rc-m{display:flex;align-items:center;gap:6px;font-size:12px;color:#a8939a;margin-top:4px;flex-wrap:wrap}
.rc-c{font-weight:700;color:#fff;background:#963E52;border-radius:999px;padding:1px 8px;font-size:11.5px}
.rc-t{border:1px solid #F4CDD4;color:#963E52;border-radius:999px;padding:0 7px;font-size:11px}
.rc-f{display:flex;align-items:center;justify-content:space-between;margin-top:6px}
.rc-d{font-size:11.5px;color:#b9a7ad;text-transform:lowercase}
.rc-buy{font-size:12.5px;font-weight:700;color:#fff;background:#EC8098;border-radius:999px;padding:4px 12px}
.rc-more{display:block;margin:12px auto 0;border:1px solid #F4CDD4;background:#fff;color:#963E52;border-radius:999px;padding:8px 18px;font-weight:600;font-size:13px;cursor:pointer}
`;
const RECENT_JS = `(function(){
  var box=document.querySelector('.rc'),list=box.querySelector('.rc-list'),more=box.querySelector('.rc-more'),all=[],shown=10;
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function when(at){var now=new Date(Date.now()+7*3600e3).toISOString().slice(0,10),y=new Date(Date.now()-17*3600e3).toISOString().slice(0,10),d=at.slice(0,10),t=at.slice(11,16);
    return d===now?'Hôm nay '+t:d===y?'Hôm qua '+t:d.slice(8,10)+'/'+d.slice(5,7)}
  function draw(){list.innerHTML=all.slice(0,shown).map(function(i){return '<a class="rc-it" href="/go?code='+i.code+'&from=recent"><div class="rc-img"'+(i.image?' style="background-image:url(&quot;'+esc(i.image)+'&quot;)"':'')+'>'+(i.image?'':esc(i.code))+'</div><div class="rc-b"><div><div class="rc-n">'+esc(i.name)+'</div><div class="rc-m"><span class="rc-c">Mã '+esc(i.code)+'</span>'+(i.collection?'<span class="rc-t">Bộ sưu tập</span>':'')+'<span>'+when(i.at)+'</span></div></div><div class="rc-f"><span class="rc-d">shopee.vn</span><span class="rc-buy">Mua</span></div></div></a>'}).join('');
    more.style.display=all.length>shown?'block':'none'}
  more.onclick=function(){shown+=10;draw()};
  fetch('/api/recent?limit=60').then(function(r){return r.json()}).then(function(d){all=d.items||[];if(all.length){box.style.display='block';draw()}}).catch(function(){});
})();`;

export function searchPage() {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tìm sản phẩm theo mã</title><meta name="robots" content="noindex">
<style>html,body{margin:0;background:transparent}body{padding:24px 12px}${WIDGET_CSS}${RECENT_CSS}</style></head>
<body>${WIDGET_HTML}<section class="rc" style="display:none"><h2>Sản phẩm vừa đăng <span>mới nhất ở trên</span></h2><div class="rc-list"></div><button class="rc-more" type="button">Xem thêm</button></section>
<script>${WIDGET_JS('', true)}avhInit(document.querySelector('.avh'));if(!/code=/.test(location.search))document.querySelector('.avh-in').focus();${RECENT_JS}</script></body></html>`;
}

// Script nhúng: <div id="avh-search"></div><script src="https://.../embed.js"></script>
export function embedScript(origin) {
  return `(function(){
  if(window.__avhLoaded)return;window.__avhLoaded=1;
  var css=document.createElement('style');css.textContent=${JSON.stringify(WIDGET_CSS)};document.head.appendChild(css);
  ${WIDGET_JS(origin)}
  var me=document.currentScript,host=document.getElementById('avh-search');
  if(!host){host=document.createElement('div');me&&me.parentNode?me.parentNode.insertBefore(host,me):document.body.appendChild(host)}
  host.innerHTML=${JSON.stringify(WIDGET_HTML)};
  avhInit(host.querySelector('.avh'));
})();`;
}
