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

export function searchPage() {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tìm sản phẩm theo mã</title><meta name="robots" content="noindex">
<style>html,body{margin:0;background:transparent}body{padding:24px 12px}${WIDGET_CSS}</style></head>
<body>${WIDGET_HTML}<script>${WIDGET_JS('', true)}avhInit(document.querySelector('.avh'));if(!/code=/.test(location.search))document.querySelector('.avh-in').focus();</script></body></html>`;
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
