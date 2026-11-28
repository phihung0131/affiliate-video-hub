// HTML cho trang tìm kiếm công khai, trang quản lý và script nhúng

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

export function adminPage(email) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quản lý video affiliate</title><meta name="robots" content="noindex">
<style>
:root{--rose:#963E52;--pink:#EC8098;--blush:#F4CDD4;--cream:#FCF6F1;--ink:#3b2a2f;--mute:#8a7479}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--cream)}
header{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;background:#fff;border-bottom:1px solid var(--blush);position:sticky;top:0;z-index:2}
h1{font-size:18px;margin:0;color:var(--rose)}main{max-width:1100px;margin:0 auto;padding:16px}
nav{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}nav button{border:1px solid var(--blush);background:#fff;border-radius:999px;padding:7px 14px;cursor:pointer;font-weight:600;color:var(--ink)}
nav button.on{background:var(--rose);color:#fff;border-color:var(--rose)}
.card{background:#fff;border:1px solid var(--blush);border-radius:14px;padding:16px;margin-bottom:14px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.kpi{background:#fff;border:1px solid var(--blush);border-radius:14px;padding:12px}.kpi b{display:block;font-size:24px;color:var(--rose)}.kpi span{font-size:12px;color:var(--mute)}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #f3e6e9;vertical-align:top}th{font-size:12px;color:var(--mute);font-weight:600}
.code{font-weight:700;color:var(--rose);font-variant-numeric:tabular-nums}.mute{color:var(--mute);font-size:12px}
.pill{display:inline-block;border-radius:999px;padding:2px 8px;font-size:12px;font-weight:600;background:#f6eef0}
.pill.posted{background:#e3f4e8;color:#226b3a}.pill.failed{background:#fde4e4;color:#a12b2b}.pill.planned{background:#fff2d9;color:#8a5a00}
input,select{font:inherit;padding:7px 9px;border:1px solid var(--blush);border-radius:9px}button.act{border:0;background:var(--pink);color:#fff;border-radius:9px;padding:8px 14px;font-weight:700;cursor:pointer}
label{display:block;font-size:13px;font-weight:600;margin:10px 0 4px}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.toast{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;padding:10px 16px;border-radius:10px;display:none}
.wrap{overflow-x:auto}
</style></head><body>
<header><h1>🎀 Video affiliate</h1><a class="mute" href="/logout">Đăng xuất</a></header>
<main><nav id="tabs"></nav><div id="view">Đang tải…</div></main><div class="toast" id="toast"></div>
<script>
var D=null,tab='today';
var TABS={today:'Hôm nay',products:'Sản phẩm',posts:'Lịch sử đăng',searches:'Tìm kiếm',settings:'Cài đặt'};
function e(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function toast(t){var x=document.getElementById('toast');x.textContent=t;x.style.display='block';setTimeout(function(){x.style.display='none'},2500)}
function api(p,o){o=o||{};o.headers={'content-type':'application/json'};return fetch('/api/admin'+p,o).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||r.status);return d})})}
function load(){return api('/overview').then(function(d){D=d;render()}).catch(function(x){document.getElementById('view').textContent='Lỗi: '+x.message})}
function pill(s){return '<span class="pill '+e(s)+'">'+e(s)+'</span>'}
function render(){
  document.getElementById('tabs').innerHTML=Object.keys(TABS).map(function(k){return '<button class="'+(k==tab?'on':'')+'" onclick="tab=\\''+k+'\\';render()">'+TABS[k]+'</button>'}).join('');
  var v=document.getElementById('view'),s=D.settings,P=D.products;
  var never=P.filter(function(p){return !p.post_count&&p.enabled}).length;
  if(tab=='today'){
    v.innerHTML='<div class="kpis"><div class="kpi"><b>'+P.length+'</b><span>sản phẩm</span></div><div class="kpi"><b>'+never+'</b><span>chưa đăng lần nào</span></div><div class="kpi"><b>'+s.videos_per_day+'</b><span>video / ngày</span></div><div class="kpi"><b>'+D.searches.total+'</b><span>lượt tìm 30 ngày</span></div></div>'+
    '<div class="card"><div class="row" style="justify-content:space-between"><b>Lịch ngày '+e(D.today.day)+'</b><button class="act" onclick="replan()">Chọn lại video hôm nay</button></div>'+
    (D.today.items.length?'<table><tr><th>Giờ</th><th>Mã</th><th>Sản phẩm</th><th>Trạng thái</th></tr>'+D.today.items.map(function(i){return '<tr><td>'+e(i.slot)+'</td><td class="code">'+e(i.code)+'</td><td>'+e(i.name||i.folder_name)+'</td><td>'+pill(i.status)+(i.error?'<div class="mute">'+e(i.error)+'</div>':'')+'</td></tr>'}).join('')+'</table>'
    :'<p class="mute">Chưa có lịch. Lịch tự tạo lúc 0h khi Claude chạy, hoặc bấm "Chọn lại video hôm nay".</p>')+'</div>';
  }
  if(tab=='products'){
    v.innerHTML='<div class="card wrap"><table><tr><th>Mã</th><th>Tên</th><th>Folder</th><th>Đã đăng</th><th>Bật</th></tr>'+P.map(function(p){
      return '<tr><td class="code">'+e(p.code)+'</td><td><input style="width:100%;min-width:220px" value="'+e(p.name||'')+'" placeholder="'+e(p.name_raw||'')+'" onchange="saveName(\\''+p.code+'\\',this.value)"><div class="mute">'+(p.link?'<a href="'+e(p.link)+'" target="_blank" rel="noopener">'+e(p.link)+'</a>':'chưa có link')+'</div></td><td class="mute">'+e(p.folder_name)+'</td><td>'+p.post_count+(p.last_posted_at?'<div class="mute">'+e(p.last_posted_at.slice(0,10))+'</div>':'')+'</td><td><input type="checkbox" '+(p.enabled?'checked':'')+' onchange="toggle(\\''+p.code+'\\',this.checked)"></td></tr>'}).join('')+'</table></div>';
  }
  if(tab=='posts'){
    v.innerHTML='<div class="card wrap"><table><tr><th>Ngày</th><th>Giờ</th><th>Mã</th><th>Sản phẩm</th><th>Trạng thái</th><th>Caption</th></tr>'+D.posts.map(function(i){return '<tr><td>'+e(i.day)+'</td><td>'+e(i.slot)+'</td><td class="code">'+e(i.code)+'</td><td>'+e(i.name||i.folder_name)+'</td><td>'+pill(i.status)+'</td><td class="mute" style="max-width:320px">'+e(i.caption||'')+'</td></tr>'}).join('')+'</table></div>';
  }
  if(tab=='searches'){
    var S=D.searches;
    v.innerHTML='<div class="kpis"><div class="kpi"><b>'+S.total+'</b><span>lượt tìm (30 ngày)</span></div><div class="kpi"><b>'+(S.found||0)+'</b><span>tìm thấy</span></div><div class="kpi"><b>'+(S.total-(S.found||0))+'</b><span>không thấy</span></div></div>'+
    '<div class="card"><b>Mã được tìm nhiều nhất</b><table><tr><th>Mã</th><th>Sản phẩm</th><th>Lượt</th></tr>'+S.top.map(function(r){return '<tr><td class="code">'+e(r.code)+'</td><td>'+e(r.name||'')+'</td><td>'+r.n+'</td></tr>'}).join('')+'</table></div>'+
    '<div class="card"><b>Mã tìm không ra</b><table><tr><th>Mã</th><th>Lượt</th></tr>'+S.missed.map(function(r){return '<tr><td class="code">'+e(r.code)+'</td><td>'+r.n+'</td></tr>'}).join('')+'</table></div>'+
    '<div class="card wrap"><b>200 lượt gần nhất</b><table><tr><th>Thời gian</th><th>Mã</th><th>Kết quả</th></tr>'+S.recent.map(function(r){return '<tr><td class="mute">'+e(r.at)+'</td><td class="code">'+e(r.code)+'</td><td>'+(r.found?'✓':'✗')+'</td></tr>'}).join('')+'</table></div>';
  }
  if(tab=='settings'){
    v.innerHTML='<div class="card"><label>Số video mỗi ngày</label><input id="vpd" type="number" min="0" max="10" value="'+s.videos_per_day+'">'+
    '<label>Giờ đăng (cách nhau bằng dấu phẩy, giờ Việt Nam)</label><input id="pt" style="width:100%" value="'+e(s.post_times.join(', '))+'">'+
    '<label>Nền tảng</label><div class="row"><label style="margin:0"><input type="checkbox" id="ptt" '+(s.platforms.indexOf('tiktok')>=0?'checked':'')+'> TikTok</label><label style="margin:0"><input type="checkbox" id="pfb" '+(s.platforms.indexOf('facebook')>=0?'checked':'')+'> Facebook Reels</label><label style="margin:0"><input type="checkbox" id="pth" '+(s.platforms.indexOf('threads')>=0?'checked':'')+'> Threads (ảnh)</label></div>'+
    '<label>Tạm dừng</label><label style="margin:0;font-weight:400"><input type="checkbox" id="pause" '+(s.paused?'checked':'')+'> Tạm dừng làm và đăng video</label>'+
    '<p><button class="act" onclick="saveSettings()">Lưu cài đặt</button></p><hr style="border:0;border-top:1px solid #f3e6e9;margin:18px 0"><b>Đổi mật khẩu</b><label>Mật khẩu hiện tại</label><input id="pw0" type="password" style="width:100%"><label>Mật khẩu mới (≥ 10 ký tự)</label><input id="pw1" type="password" style="width:100%"><p><button class="act" onclick="changePw()">Đổi mật khẩu</button></p>'+
    '<p class="mute">Lịch Claude chạy lúc 0h mỗi ngày: đồng bộ folder mới trên Drive, chọn video (ưu tiên sản phẩm chưa đăng), dựng video và hẹn đăng theo các giờ trên.</p></div>';
  }
}
function saveName(c,v){api('/products/'+c,{method:'PATCH',body:JSON.stringify({name:v})}).then(function(){toast('Đã lưu tên '+c);load()}).catch(function(x){toast(x.message)})}
function toggle(c,on){api('/products/'+c,{method:'PATCH',body:JSON.stringify({enabled:on})}).then(function(){toast(on?'Đã bật':'Đã tắt');load()}).catch(function(x){toast(x.message)})}
function replan(){api('/replan',{method:'POST',body:JSON.stringify({day:D.today.day})}).then(function(){toast('Đã chọn lại');load()}).catch(function(x){toast(x.message)})}
function saveSettings(){var pl=[];if(document.getElementById('ptt').checked)pl.push('tiktok');if(document.getElementById('pfb').checked)pl.push('facebook');if(document.getElementById('pth').checked)pl.push('threads');
  api('/settings',{method:'PUT',body:JSON.stringify({videos_per_day:Number(document.getElementById('vpd').value),post_times:document.getElementById('pt').value.split(',').map(function(x){return x.trim()}).filter(Boolean),platforms:pl,paused:document.getElementById('pause').checked})})
  .then(function(){toast('Đã lưu');load()}).catch(function(x){toast(x.message)})}
function changePw(){api('/password',{method:'POST',body:JSON.stringify({current:document.getElementById('pw0').value,next:document.getElementById('pw1').value})}).then(function(){toast('Đã đổi mật khẩu, đăng nhập lại nhé');setTimeout(function(){location.href='/login'},1200)}).catch(function(x){toast(x.message)})}
load();
</script></body></html>`;
}

export function loginPage(msg) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Đăng nhập</title><meta name="robots" content="noindex">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FCF6F1;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#3b2a2f}
form{background:#fff;border:1px solid #F4CDD4;border-radius:18px;padding:28px;width:min(340px,90vw)}h1{margin:0 0 16px;font-size:20px;color:#963E52}
input{width:100%;box-sizing:border-box;font:inherit;padding:11px 12px;border:2px solid #F4CDD4;border-radius:12px;outline:none}input:focus{border-color:#EC8098}
button{margin-top:12px;width:100%;border:0;border-radius:12px;padding:12px;background:#963E52;color:#fff;font-weight:700;font-size:15px;cursor:pointer}
.e{color:#a12b2b;font-size:14px;margin-top:10px;min-height:1em}</style></head><body>
<form method="post" action="/login"><h1>🎀 Quản lý video</h1><input type="password" name="password" placeholder="Mật khẩu" autocomplete="current-password" autofocus required>
<button type="submit">Đăng nhập</button><div class="e">${esc(msg)}</div></form></body></html>`;
}
