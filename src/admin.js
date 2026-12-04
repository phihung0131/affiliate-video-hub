// Trang quản lý (/admin) và trang đăng nhập — giao diện mới, icon Lucide (không dùng emoji)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const LUCIDE = 'https://cdn.jsdelivr.net/npm/lucide@0.460.0/dist/umd/lucide.min.js';
const FONT = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap';

const CSS = String.raw`
:root{--bg:#f6f5f4;--card:#fff;--line:#eae7e5;--line2:#f2efed;--ink:#1d1a1b;--ink2:#4a4446;--mute:#8b8385;
--brand:#963E52;--brand2:#b2556a;--brandbg:#f8ecef;--ok:#1f7a45;--okbg:#e7f5ec;--warn:#9a6200;--warnbg:#fdf3dd;
--bad:#b42318;--badbg:#fdeceb;--info:#2557a7;--infobg:#e9f0fc;--r:12px;--sh:0 1px 2px rgba(20,10,15,.04),0 1px 3px rgba(20,10,15,.05)}
*{box-sizing:border-box}html,body{margin:0}
body{font-family:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:14px;color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}
a{color:var(--brand);text-decoration:none}a:hover{text-decoration:underline}
svg.lucide{width:16px;height:16px;stroke-width:2;flex:none;vertical-align:-3px}
.app{display:grid;grid-template-columns:232px 1fr;min-height:100vh}
.side{background:#fff;border-right:1px solid var(--line);padding:18px 12px;position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:4px}
.logo{display:flex;align-items:center;gap:10px;padding:4px 10px 18px}
.logo .mk{width:34px;height:34px;border-radius:10px;background:var(--brand);color:#fff;display:grid;place-items:center;font-weight:700;font-size:15px}
.logo b{display:block;font-size:14px}.logo span{font-size:12px;color:var(--mute)}
.nav{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:9px;color:var(--ink2);font-weight:500;cursor:pointer;border:0;background:none;font:inherit;text-align:left;width:100%}
.nav:hover{background:var(--line2)}.nav.on{background:var(--brandbg);color:var(--brand);font-weight:600}
.nav .cnt{margin-left:auto;font-size:11px;background:var(--badbg);color:var(--bad);border-radius:999px;padding:1px 7px;font-weight:600}
.side .foot{margin-top:auto;border-top:1px solid var(--line);padding-top:10px}
.main{min-width:0;padding:22px 28px 60px;max-width:1240px;width:100%}
.top{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:18px;flex-wrap:wrap}
.top h1{margin:0;font-size:22px;font-weight:700;letter-spacing:-.01em}.top p{margin:4px 0 0;color:var(--mute)}
.acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.grid{display:grid;gap:14px}.grid>*{min-width:0}.g2{grid-template-columns:1.35fr 1fr}.g3{grid-template-columns:repeat(3,1fr)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:14px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:14px 16px;box-shadow:var(--sh)}
.kpi .l{display:flex;align-items:center;gap:7px;color:var(--mute);font-size:12.5px;font-weight:500}
.kpi .v{font-size:26px;font-weight:700;margin-top:6px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.kpi .s{font-size:12px;color:var(--mute);margin-top:2px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--sh);margin-bottom:14px;min-width:0}
.ch{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line2);flex-wrap:wrap}
.ch h3{margin:0;font-size:14.5px;font-weight:600;display:flex;align-items:center;gap:8px}.ch .sub{color:var(--mute);font-size:12.5px;font-weight:400}
.cb{padding:14px 16px}.cb.p0{padding:0}
.btn{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:9px;padding:7px 12px;font:inherit;font-weight:500;cursor:pointer;white-space:nowrap}
.btn:hover{background:var(--line2)}.btn:disabled{opacity:.55;cursor:default}
.btn.pri{background:var(--brand);border-color:var(--brand);color:#fff}.btn.pri:hover{background:var(--brand2)}
.btn.dng{color:var(--bad);border-color:#f3c9c5}.btn.dng:hover{background:var(--badbg)}
.btn.sm{padding:4px 8px;font-size:12.5px;border-radius:7px}.btn.ic{padding:6px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px 14px;border-bottom:1px solid var(--line2);vertical-align:middle}
th{font-size:12px;color:var(--mute);font-weight:500;background:#fcfbfb;position:sticky;top:0;white-space:nowrap}
tr:last-child td{border-bottom:0}tbody tr:hover td{background:#fcfafa}
.tw{overflow:auto}.num{text-align:right;font-variant-numeric:tabular-nums}
.code{font-weight:700;color:var(--brand);font-variant-numeric:tabular-nums;letter-spacing:.02em}
.mute{color:var(--mute)}.sm{font-size:12.5px}.b{font-weight:600}.ell{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.badge{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:600;white-space:nowrap;background:var(--line2);color:var(--ink2)}
.badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.8}
.badge.ok{background:var(--okbg);color:var(--ok)}.badge.warn{background:var(--warnbg);color:var(--warn)}.badge.bad{background:var(--badbg);color:var(--bad)}.badge.info{background:var(--infobg);color:var(--info)}.badge.brand{background:var(--brandbg);color:var(--brand)}
.tag{display:inline-block;border:1px solid var(--line);border-radius:6px;padding:0 6px;font-size:11px;font-weight:600;color:var(--ink2);margin-right:3px}
.tag.on{background:var(--ink);border-color:var(--ink);color:#fff}
.seg{display:inline-flex;background:var(--line2);border-radius:9px;padding:3px;gap:2px}
.seg button{white-space:nowrap;border:0;background:none;padding:5px 12px;border-radius:7px;font:inherit;font-weight:500;color:var(--ink2);cursor:pointer}
.seg button.on{background:#fff;color:var(--ink);box-shadow:var(--sh);font-weight:600}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:4px 11px;font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;color:var(--ink2)}
.chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}.chip i{font-style:normal;opacity:.6;margin-left:4px}
.inp,select.inp{font:inherit;padding:7px 10px;border:1px solid var(--line);border-radius:9px;background:#fff;color:var(--ink);outline:none;min-width:0}
.inp:focus{border-color:var(--brand2);box-shadow:0 0 0 3px var(--brandbg)}
.search{position:relative}.search svg{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--mute)}.search .inp{padding-left:32px;width:240px}
.name-in{border:1px solid transparent;background:transparent;width:100%;min-width:220px;padding:5px 8px;margin-left:-8px;border-radius:7px;font:inherit;font-weight:500;color:var(--ink)}
.name-in:hover{border-color:var(--line)}.name-in:focus{border-color:var(--brand2);background:#fff;outline:none;box-shadow:0 0 0 3px var(--brandbg)}
.sw{position:relative;display:inline-block;width:34px;height:20px;flex:none}.sw input{opacity:0;width:0;height:0}
.sw span{position:absolute;inset:0;background:#d9d4d6;border-radius:999px;transition:.15s;cursor:pointer}
.sw span::after{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;background:#fff;border-radius:50%;transition:.15s;box-shadow:0 1px 2px rgba(0,0,0,.2)}
.sw input:checked+span{background:var(--brand)}.sw input:checked+span::after{transform:translateX(14px)}
.field{margin-bottom:16px}.field>label{display:block;font-weight:600;margin-bottom:6px}.field .hint{color:var(--mute);font-size:12.5px;margin-top:5px}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.between{justify-content:space-between}
.opt{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid var(--line2)}.opt:last-child{border-bottom:0}
.opt b{display:block;font-weight:600}.opt span{color:var(--mute);font-size:12.5px}
.tl{display:flex;flex-direction:column}
.tli{display:grid;grid-template-columns:58px 1fr auto;gap:12px;align-items:center;padding:11px 16px;border-bottom:1px solid var(--line2)}.tli:last-child{border-bottom:0}
.tli .t{font-weight:700;font-variant-numeric:tabular-nums}.tli .n{min-width:0}.tli .n div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.day{padding:10px 16px;border-bottom:1px solid var(--line2)}.day:last-child{border-bottom:0}
.day .dh{display:flex;justify-content:space-between;font-weight:600;margin-bottom:6px}.day .it{display:flex;gap:8px;align-items:center;font-size:13px;padding:2px 0;min-width:0}
.empty{padding:28px 16px;text-align:center;color:var(--mute)}
.bars{display:flex;align-items:flex-end;gap:4px;height:190px;padding:10px 4px 0}
.bars .c{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0;position:relative}
.bars .c i{display:block;width:100%;max-width:34px;background:#e7c9d0;border-radius:5px 5px 2px 2px;min-height:2px}.bars .c:hover i{background:var(--brand)}
.bars .c em{font-style:normal;font-size:10.5px;color:var(--ink2);font-weight:600;margin-bottom:3px}.bars .c small{font-size:10.5px;color:var(--mute);margin-top:6px;white-space:nowrap;height:13px}
.delta{font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:2px;margin-top:4px}.delta.up{color:var(--ok)}.delta.down{color:var(--bad)}
.note{display:flex;gap:10px;background:var(--infobg);color:#24426f;border-radius:10px;padding:11px 13px;font-size:13px;line-height:1.5}.note svg{margin-top:2px}
.note.warn{background:var(--warnbg);color:#6b4500}
.steps{counter-reset:s;display:grid;gap:10px}.step{display:grid;grid-template-columns:26px 1fr;gap:10px;align-items:start}
.step::before{counter-increment:s;content:counter(s);width:24px;height:24px;border-radius:50%;background:var(--brandbg);color:var(--brand);display:grid;place-items:center;font-weight:700;font-size:12px}
.pre{white-space:pre-wrap;font-size:12.5px;background:#faf8f8;border:1px solid var(--line2);border-radius:10px;padding:12px;margin:0;line-height:1.55}
code{background:var(--line2);border-radius:5px;padding:1px 5px;font-size:12.5px}
details>summary{cursor:pointer;list-style:none}details>summary::-webkit-details-marker{display:none}
.drow td{background:#fcfafa;padding-top:0}.drow .pre{margin-top:2px}
.pager{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-top:1px solid var(--line2);color:var(--mute);font-size:12.5px}
#toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(20px);background:var(--ink);color:#fff;padding:10px 16px;border-radius:10px;display:flex;gap:8px;align-items:center;opacity:0;pointer-events:none;transition:.2s;z-index:50;box-shadow:0 8px 24px rgba(0,0,0,.2)}
#toast.on{opacity:1;transform:translateX(-50%)}
.modal{position:fixed;inset:0;background:rgba(20,12,15,.35);display:grid;place-items:center;z-index:40;padding:16px}
.modal .box{background:#fff;border-radius:14px;padding:20px;max-width:420px;width:100%;box-shadow:0 20px 50px rgba(0,0,0,.2)}
.modal h4{margin:0 0 8px;font-size:16px}.modal p{margin:0 0 18px;color:var(--ink2);line-height:1.5}
.skel{padding:40px;text-align:center;color:var(--mute)}
.mtop{display:none}
@media (max-width:960px){.g2,.g3{grid-template-columns:1fr}}
@media (max-width:760px){
 .app{grid-template-columns:1fr}.side{position:sticky;top:0;z-index:20;height:auto;flex-direction:row;overflow-x:auto;padding:8px;gap:2px;border-right:0;border-bottom:1px solid var(--line)}
 .logo,.side .foot{display:none}.nav{width:auto;white-space:nowrap;padding:8px 10px}.nav .cnt{margin-left:4px}
 .main{padding:16px 14px 50px}.search .inp{width:100%}.search{flex:1}
 th,td{padding:9px 10px}.hide-m{display:none}
 .top h1{font-size:19px}.kpis{grid-template-columns:1fr 1fr;gap:10px}.kpi{padding:12px}.kpi .v{font-size:22px}
 .ch{padding:12px 14px}.ch>.row{width:100%}.acts{width:100%}.acts .seg{flex:1}.acts .seg button{flex:1}
 table.mc thead{display:none}table.mc,table.mc tbody{display:block}
 table.mc tr{display:flex;flex-wrap:wrap;align-items:center;gap:5px 10px;padding:11px 14px;border-bottom:1px solid var(--line2)}
 table.mc tbody tr:hover td{background:none}table.mc td{padding:0;border:0}
 table.mc td.full{order:9;flex-basis:100%;min-width:0}table.mc td.full .ell{max-width:100%!important}
 table.mc td.push{margin-left:auto}table.mc td.num{text-align:left}
 table.mc td[data-l]::before{content:attr(data-l);color:var(--mute);font-size:12px;margin-right:4px;font-weight:400}
 table.mc tr.drow{display:block;padding-top:0;background:#fcfafa}table.mc tr.drow td{display:block}
 table.mc .name-in{min-width:0;margin-left:-8px}
 .opt{flex-wrap:wrap}.opt>div{text-align:left!important}.day .it .badge{flex:none}
 .tli{grid-template-columns:48px 1fr;padding:10px 14px}.tli .badge{grid-column:2;justify-self:start}
 .drow .grid{grid-template-columns:1fr!important}.drow .row{flex-direction:row!important}
 #toast{width:max-content;max-width:92vw}
}`;

const JS = String.raw`
var D=null,page=(location.hash||'#overview').slice(1),FB=null,period='day';
var PAGES={overview:['Tổng quan','layout-dashboard'],schedule:['Lịch đăng','calendar-clock'],products:['Sản phẩm','package'],stats:['Thống kê tra mã','chart-column'],facebook:['Facebook','message-square-text'],settings:['Cài đặt','settings']};
var ST={planned:['Chờ dựng','warn'],rendered:['Đã dựng','info'],scheduled:['Đã hẹn đăng','brand'],posted:['Đã đăng','ok'],failed:['Lỗi','bad'],skipped:['Bỏ qua','']};
var WD=['CN','T2','T3','T4','T5','T6','T7'];
function e(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function I(n){return '<i data-lucide="'+n+'"></i>'}
function icons(){if(window.lucide)lucide.createIcons()}
function $(id){return document.getElementById(id)}
function toast(t,bad){var x=$('toast');x.innerHTML=I(bad?'circle-alert':'circle-check')+'<span>'+e(t)+'</span>';icons();x.classList.add('on');clearTimeout(x._t);x._t=setTimeout(function(){x.classList.remove('on')},2600)}
function ask(title,text,okLabel,danger){return new Promise(function(res){var m=document.createElement('div');m.className='modal';
  m.innerHTML='<div class="box"><h4>'+e(title)+'</h4><p>'+e(text)+'</p><div class="row" style="justify-content:flex-end"><button class="btn" data-a="0">Huỷ</button><button class="btn '+(danger?'dng':'pri')+'" data-a="1">'+e(okLabel||'Đồng ý')+'</button></div></div>';
  m.onclick=function(ev){var a=ev.target.closest('[data-a]');if(ev.target===m||a){m.remove();res(!!(a&&a.dataset.a==='1'))}};document.body.appendChild(m)})}
function api(p,o){o=o||{};o.headers={'content-type':'application/json'};return fetch('/api/admin'+p,o).then(function(r){if(r.status===401){location.href='/login';throw new Error('Cần đăng nhập')}return r.json().then(function(d){if(!r.ok)throw new Error(d.error||('HTTP '+r.status));return d})})}
function badge(s){var x=ST[s]||[s,''];return '<span class="badge '+x[1]+'">'+e(x[0])+'</span>'}
function fday(d,withYear){if(!d)return '';var p=d.split('-'),w=new Date(d+'T00:00:00Z').getUTCDay();return WD[w]+', '+p[2]+'/'+p[1]+(withYear?'/'+p[0]:'')}
function vnTime(t,withDate){if(!t)return '';var d=new Date(new Date(t).getTime()+7*3600e3).toISOString();var hm=d.slice(11,16);return withDate===false?hm:d.slice(8,10)+'/'+d.slice(5,7)+' '+hm}
function pname(p){return p?(p.name||p.folder_name||''):''}
function P(code){return D&&D._pm[code]}
function plat(r){var o='';if(r.tiktok_ref)o+='<span class="tag" title="TikTok">TT</span>';if(r.facebook_ref)o+='<span class="tag" title="Facebook Reels">FB</span>';if(r.threads_ref)o+='<span class="tag" title="Threads">TH</span>';return o||'<span class="mute">—</span>'}
function fmt(n){return Number(n||0).toLocaleString('vi-VN')}

function load(silent){return api('/overview').then(function(d){d._pm={};d.products.forEach(function(p){d._pm[p.code]=p});D=d;FB=d.fb;render()}).catch(function(x){if(!silent)$('view').innerHTML='<div class="card"><div class="empty">'+I('circle-alert')+' Lỗi tải dữ liệu: '+e(x.message)+'</div></div>';icons()})}
function go(p){page=p;location.hash=p;render();window.scrollTo(0,0)}
window.addEventListener('hashchange',function(){var p=location.hash.slice(1);if(PAGES[p]&&p!==page){page=p;render()}});

function nav(){var fails=D?D.upcoming.reduce(function(a,d){return a+d.items.filter(function(i){return i.status==='failed'}).length},0):0;
  $('nav').innerHTML=Object.keys(PAGES).map(function(k){var c=k==='schedule'&&fails?'<span class="cnt">'+fails+'</span>':(k==='facebook'&&FB&&!FB.connected?'<span class="cnt">!</span>':'');
    return '<button class="nav'+(k===page?' on':'')+'" onclick="go(\''+k+'\')">'+I(PAGES[k][1])+'<span>'+PAGES[k][0]+'</span>'+c+'</button>'}).join('')}
function head(title,sub,acts){return '<div class="top"><div><h1>'+title+'</h1>'+(sub?'<p>'+sub+'</p>':'')+'</div><div class="acts">'+(acts||'')+'</div></div>'}
function render(){if(!PAGES[page])page='overview';nav();if(!D)return;var v=$('view');
  ({overview:vOverview,schedule:vSchedule,products:vProducts,stats:vStats,facebook:vFacebook,settings:vSettings})[page](v);icons()}

/* ---------- Tổng quan ---------- */
function allUpcoming(){var out=[];D.upcoming.forEach(function(d){d.items.forEach(function(i){out.push(i)});if(d.collection)out.push(d.collection)});return out}
function vOverview(v){var s=D.settings,Pr=D.products,on=Pr.filter(function(p){return p.enabled}).length,never=Pr.filter(function(p){return p.enabled&&!p.post_count}).length;
  var up=allUpcoming().filter(function(i){return i.status!=='posted'&&i.status!=='skipped'}),sch=up.filter(function(i){return i.status==='scheduled'}).length;
  var kp='<div class="kpis">'+
   kpi('package','Sản phẩm',fmt(Pr.length),on+' đang bật')+
   kpi('sparkles','Chưa đăng lần nào',fmt(never),'trong số đang bật')+
   kpi('calendar-clock','Đã hẹn đăng',sch+'<span class="mute" style="font-size:16px"> / 10</span>',up.length+' bài sắp tới (7 ngày)')+
   kpi('search','Lượt tra mã hôm nay',fmt(D.searches_today),fmt(D.searches.total)+' lượt trong 30 ngày')+
   kpi('message-square-text','Facebook',FB&&FB.connected?'<span style="font-size:17px">Đã kết nối</span>':'<span style="font-size:17px;color:var(--bad)">Chưa kết nối</span>',FB&&FB.connected?e(FB.page_name||''):'Vào mục Facebook để kết nối')+'</div>';
  var t=D.today,rows=t.items.map(function(i){return {t:i.slot,code:i.code,name:i.name||i.folder_name,status:i.status,err:i.error,col:false}});
  if(t.collection)rows.push({t:t.collection.slot,code:t.collection.codes||'',name:'Bộ sưu tập'+(t.collection.theme?': '+t.collection.theme:''),status:t.collection.status,err:t.collection.error,col:true});
  rows.sort(function(a,b){return a.t<b.t?-1:1});
  var today='<div class="card"><div class="ch"><h3>'+I('clock')+'Lịch hôm nay <span class="sub">'+fday(t.day,true)+'</span></h3><button class="btn sm" onclick="replan()">'+I('rotate-ccw')+'Chọn lại video</button></div>'+
   (rows.length?'<div class="tl">'+rows.map(function(r){return '<div class="tli"><div class="t">'+e(r.t)+'</div><div class="n"><div>'+(r.col?I('layers')+' ':'')+'<span class="code">'+e(r.code)+'</span> &nbsp;'+e(r.name)+'</div>'+(r.err?'<div class="sm" style="color:var(--bad)">'+e(r.err)+'</div>':'')+'</div>'+badge(r.status)+'</div>'}).join('')+'</div>'
   :'<div class="empty">Chưa có lịch cho hôm nay.<br><span class="sm">Lịch tự tạo khi Claude chạy lúc 05:13, hoặc bấm “Chọn lại video”.</span></div>')+'</div>';
  var wk='<div class="card"><div class="ch"><h3>'+I('calendar-days')+'7 ngày tới</h3><button class="btn sm" onclick="go(\'schedule\')">Xem tất cả '+I('chevron-right')+'</button></div>'+
   D.upcoming.slice(1).map(function(d){var its=d.items.slice();var all=its.map(function(i){return '<div class="it"><span class="mute" style="width:40px">'+e(i.slot)+'</span><span class="code">'+e(i.code)+'</span><span class="ell" style="flex:1">'+e(i.name||i.folder_name)+'</span>'+badge(i.status)+'</div>'});
     if(d.collection)all.push('<div class="it"><span class="mute" style="width:40px">'+e(d.collection.slot)+'</span>'+I('layers')+'<span class="ell" style="flex:1">Bộ sưu tập'+(d.collection.theme?': '+e(d.collection.theme):'')+'</span>'+badge(d.collection.status)+'</div>');
     return '<div class="day"><div class="dh"><span>'+fday(d.day)+'</span><span class="mute sm">'+all.length+' bài</span></div>'+(all.join('')||'<div class="mute sm">Chưa lên lịch</div>')+'</div>'}).join('')+'</div>';
  var sys='<div class="card"><div class="ch"><h3>'+I('shield-check')+'Vận hành</h3><button class="btn sm" onclick="go(\'settings\')">'+I('settings')+'Cài đặt</button></div><div class="cb">'+
   (s.paused?'<div class="note warn" style="margin-bottom:12px">'+I('pause')+'<div>Đang <b>tạm dừng</b>: Claude không làm video mới.</div></div>':'')+
   opt('Số video mỗi ngày',s.videos_per_day+' video')+opt('Khung giờ',s.post_times.slice(0,s.videos_per_day).join(' · ')||'—')+
   opt('Nền tảng',['tiktok','facebook','threads'].map(function(p){return '<span class="tag'+(s.platforms.indexOf(p)>=0?' on':'')+'">'+{tiktok:'TikTok',facebook:'Facebook',threads:'Threads'}[p]+'</span>'}).join(''))+
   opt('Video bộ sưu tập',s.collection_every?('Mỗi '+s.collection_every+' ngày'):'Tắt')+
   opt('Bình luận link Facebook',FB&&FB.last_run?('Lần cuối '+vnTime(FB.last_run.at)+' · '+FB.last_run.commented+' bình luận'):(FB&&FB.connected?'Chưa chạy':'Chưa kết nối'))+
   opt('Claude chạy tự động','Mỗi ngày lúc 05:13')+'</div></div>';
  v.innerHTML=head('Tổng quan','Kênh @dieplam1403 · TikTok, Facebook Reels, Threads','<button class="btn" onclick="load()">'+I('refresh-cw')+'Làm mới</button>')+kp+
   '<div class="grid g2"><div>'+today+sys+'</div><div>'+wk+'</div></div>'}
function kpi(ic,l,v,s){return '<div class="kpi"><div class="l">'+I(ic)+e(l)+'</div><div class="v">'+v+'</div><div class="s">'+s+'</div></div>'}
function opt(a,b){return '<div class="opt"><span>'+a+'</span><div style="text-align:right">'+b+'</div></div>'}

/* ---------- Lịch đăng ---------- */
var SF={when:'up',status:'',q:'',open:null};
function schedRows(){var rows=[],today=D.today.day;
  D.posts.forEach(function(p){rows.push({k:'p'+p.id,type:'post',day:p.day,slot:p.slot,code:p.code,name:p.name||p.folder_name,status:p.status,caption:p.caption,error:p.error,video:p.video_file_id,r:p})});
  D.collections.forEach(function(c){rows.push({k:'c'+c.id,type:'col',day:c.day,slot:c.slot,code:c.codes||'',name:'Bộ sưu tập'+(c.theme?': '+c.theme:''),status:c.status,caption:c.caption,error:c.error,video:c.video_file_id,r:c})});
  return rows.filter(function(r){return SF.when==='up'?r.day>=today:r.day<today})}
function vSchedule(v){var all=schedRows(),cnt={};all.forEach(function(r){cnt[r.status]=(cnt[r.status]||0)+1});
  var chips='<div class="chips"><button class="chip'+(!SF.status?' on':'')+'" onclick="SF.status=\'\';render()">Tất cả<i>'+all.length+'</i></button>'+Object.keys(ST).filter(function(k){return cnt[k]}).map(function(k){return '<button class="chip'+(SF.status===k?' on':'')+'" onclick="SF.status=\''+k+'\';render()">'+ST[k][0]+'<i>'+cnt[k]+'</i></button>'}).join('')+'</div>';
  var tb='<div class="card"><div class="ch"><div class="seg"><button class="'+(SF.when==='up'?'on':'')+'" onclick="SF.when=\'up\';SF.status=\'\';render()">Sắp tới</button><button class="'+(SF.when==='past'?'on':'')+'" onclick="SF.when=\'past\';SF.status=\'\';render()">Đã qua</button></div>'+
   '<div class="row">'+chips+'<label class="search">'+I('search')+'<input class="inp" placeholder="Tìm mã, tên, caption…" value="'+e(SF.q)+'" oninput="SF.q=this.value;schedBody()"></label></div></div><div class="tw" id="sb"></div></div>';
  v.innerHTML=head('Lịch đăng','Bài video đơn và video bộ sưu tập. Bấm vào một dòng để xem caption, lỗi và file video.','<button class="btn" onclick="load()">'+I('refresh-cw')+'Làm mới</button>')+tb;schedBody()}
function schedBody(){var el=$('sb');if(!el)return;
  var q=SF.q.trim().toLowerCase(),rows=schedRows().filter(function(r){return(!SF.status||r.status===SF.status)&&(!q||(r.code+' '+r.name+' '+(r.caption||'')).toLowerCase().indexOf(q)>=0)});
  rows.sort(function(a,b){var x=a.day+a.slot,y=b.day+b.slot;return SF.when==='up'?(x<y?-1:1):(x<y?1:-1)});
  if(!rows.length){el.innerHTML='<div class="empty">Không có bài nào khớp bộ lọc.</div>';return}
  el.innerHTML='<table class="mc"><thead><tr><th>Ngày</th><th>Giờ</th><th>Mã</th><th>Sản phẩm</th><th class="hide-m">Đăng lên</th><th>Trạng thái</th><th></th></tr></thead><tbody>'+rows.map(function(r){var op=SF.open===r.k;
   return '<tr style="cursor:pointer" onclick="SF.open=SF.open===\''+r.k+'\'?null:\''+r.k+'\';schedBody()"><td class="b">'+fday(r.day)+'</td><td>'+e(r.slot)+'</td><td><span class="code">'+e(r.code)+'</span></td><td class="full"><div class="ell" style="max-width:340px">'+(r.type==='col'?I('layers')+' ':'')+e(r.name)+'</div></td><td class="hide-m">'+plat(r.r)+'</td><td class="push">'+badge(r.status)+'</td><td class="mute">'+I(op?'chevron-down':'chevron-right')+'</td></tr>'+
   (op?'<tr class="drow"><td colspan="7"><div class="grid" style="grid-template-columns:1fr auto;gap:12px;align-items:start"><div>'+(r.error?'<div class="note warn" style="margin-bottom:8px">'+I('circle-alert')+'<div>'+e(r.error)+'</div></div>':'')+'<pre class="pre">'+e(r.caption||'(chưa có caption)')+'</pre></div><div class="row" style="flex-direction:column;align-items:stretch">'+
    (r.video?'<a class="btn sm" target="_blank" rel="noopener" href="https://drive.google.com/file/d/'+e(r.video)+'/view" onclick="event.stopPropagation()">'+I('film')+'Xem video</a>':'')+
    (r.caption?'<button class="btn sm" onclick="event.stopPropagation();copy('+JSON.stringify(r.caption).replace(/"/g,'&quot;')+')">'+I('copy')+'Copy caption</button>':'')+'</div></div></td></tr>':'')}).join('')+'</tbody></table>';icons()}
function copy(t){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){toast('Đã copy')},function(){toast('Không copy được',1)})}

/* ---------- Sản phẩm ---------- */
var PF={f:'all',q:'',sort:'new',pg:0},PS=50;
function vProducts(v){var Pr=D.products,sc=D.search_by_code||{};
  var F={all:['Tất cả',function(){return true}],on:['Đang bật',function(p){return p.enabled}],off:['Đã tắt',function(p){return !p.enabled}],never:['Chưa đăng',function(p){return p.enabled&&!p.post_count}],nolink:['Thiếu link',function(p){return !p.link}]};
  var chips='<div class="chips">'+Object.keys(F).map(function(k){return '<button class="chip'+(PF.f===k?' on':'')+'" onclick="PF.f=\''+k+'\';PF.pg=0;render()">'+F[k][0]+'<i>'+Pr.filter(F[k][1]).length+'</i></button>'}).join('')+'</div>';
  v.innerHTML=head('Sản phẩm',fmt(Pr.length)+' sản phẩm đồng bộ từ Google Drive. Sửa tên trực tiếp trong bảng; tắt sản phẩm để không làm video cho mã đó.','')+
   '<div class="card"><div class="ch">'+chips+'<div class="row"><select class="inp" onchange="PF.sort=this.value;PF.pg=0;prodBody()">'+[['new','Mã mới nhất'],['old','Mã cũ nhất'],['posts','Đăng nhiều nhất'],['search','Tra nhiều nhất'],['last','Đăng gần nhất']].map(function(o){return '<option value="'+o[0]+'"'+(PF.sort===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select>'+
   '<label class="search">'+I('search')+'<input class="inp" placeholder="Tìm mã hoặc tên…" value="'+e(PF.q)+'" oninput="PF.q=this.value;PF.pg=0;prodBody()"></label></div></div><div id="pb"></div></div>';
  PF._F=F;prodBody()}
function prodBody(){var el=$('pb');if(!el)return;var sc=D.search_by_code||{},q=PF.q.trim().toLowerCase();
  var rows=D.products.filter(PF._F[PF.f][1]).filter(function(p){return !q||(p.code+' '+(p.name||'')+' '+(p.name_raw||'')+' '+p.folder_name).toLowerCase().indexOf(q)>=0});
  var S={new:function(a,b){return a.code<b.code?1:-1},old:function(a,b){return a.code<b.code?-1:1},posts:function(a,b){return b.post_count-a.post_count||(a.code<b.code?1:-1)},search:function(a,b){return (sc[b.code]||0)-(sc[a.code]||0)||(a.code<b.code?1:-1)},last:function(a,b){return String(b.last_posted_at||'')<String(a.last_posted_at||'')?-1:1}};
  rows.sort(S[PF.sort]);var n=rows.length,pages=Math.max(1,Math.ceil(n/PS));if(PF.pg>=pages)PF.pg=pages-1;var sl=rows.slice(PF.pg*PS,PF.pg*PS+PS);
  el.innerHTML=(n?'<div class="tw"><table class="mc"><thead><tr><th>Mã</th><th>Sản phẩm</th><th class="num">Đã đăng</th><th class="num hide-m">Lượt tra</th><th class="hide-m">Link</th><th>Bật</th></tr></thead><tbody>'+sl.map(function(p){
    return '<tr'+(p.enabled?'':' style="opacity:.55"')+'><td><span class="code">'+e(p.code)+'</span></td><td class="full"><input class="name-in" value="'+e(p.name||'')+'" placeholder="'+e(p.name_raw||p.folder_name)+'" title="'+e(p.name_raw||'')+'" onkeydown="if(event.key===\'Enter\')this.blur()" onchange="saveName(\''+p.code+'\',this.value)"><div class="mute sm ell" style="max-width:420px">Folder '+e(p.folder_name)+'</div></td>'+
    '<td class="num" data-l="Đã đăng"><b>'+p.post_count+'</b>'+(p.last_posted_at?'<div class="mute sm" style="display:inline-block;margin-left:4px">'+e(p.last_posted_at.slice(8,10)+'/'+p.last_posted_at.slice(5,7))+'</div>':'')+'</td><td class="num" data-l="Tra">'+(sc[p.code]||'<span class="mute">0</span>')+'</td>'+
    '<td>'+(p.link?'<div class="row" style="gap:4px;flex-wrap:nowrap"><a class="btn ic sm" href="'+e(p.link)+'" target="_blank" rel="noopener" title="'+e(p.link)+'">'+I('external-link')+'</a><button class="btn ic sm" title="Copy link" onclick="copy(\''+e(p.link)+'\')">'+I('copy')+'</button></div>':'<span class="badge bad">Thiếu</span>')+'</td>'+
    '<td class="push"><label class="sw"><input type="checkbox"'+(p.enabled?' checked':'')+' onchange="toggle(\''+p.code+'\',this.checked)"><span></span></label></td></tr>'}).join('')+'</tbody></table></div>'
    :'<div class="empty">Không có sản phẩm nào khớp.</div>')+
   (n>PS?'<div class="pager"><span>'+(PF.pg*PS+1)+'–'+Math.min(n,PF.pg*PS+PS)+' / '+n+'</span><div class="row"><button class="btn sm" '+(PF.pg?'':'disabled')+' onclick="PF.pg--;prodBody()">'+I('chevron-left')+'Trước</button><button class="btn sm" '+(PF.pg<pages-1?'':'disabled')+' onclick="PF.pg++;prodBody()">Sau'+I('chevron-right')+'</button></div></div>':'');icons()}
function saveName(c,v){api('/products/'+c,{method:'PATCH',body:JSON.stringify({name:v})}).then(function(p){D._pm[c].name=p.name;toast('Đã lưu tên mã '+c)}).catch(function(x){toast(x.message,1)})}
function toggle(c,on){api('/products/'+c,{method:'PATCH',body:JSON.stringify({enabled:on})}).then(function(){D._pm[c].enabled=on?1:0;toast((on?'Đã bật':'Đã tắt')+' mã '+c);render()}).catch(function(x){toast(x.message,1);render()})}

/* ---------- Thống kê ---------- */
var PL={day:'Hôm nay',week:'7 ngày',month:'30 ngày'},PREV={day:'so với hôm qua',week:'so với 7 ngày trước'};
function vStats(v){v.innerHTML=head('Thống kê tra mã','Lượt khách nhập mã trên trang tra cứu. Cùng một khách tra lại cùng mã trong 30 phút chỉ tính 1 lượt; bot không tính.',
  '<div class="seg">'+Object.keys(PL).map(function(p){return '<button class="'+(p===period?'on':'')+'" onclick="period=\''+p+'\';render()">'+PL[p]+'</button>'}).join('')+'</div><button class="btn" onclick="render()">'+I('refresh-cw')+'Làm mới</button>')+'<div id="dash"><div class="skel">Đang tải thống kê…</div></div>';
  api('/stats?period='+period).then(dash).catch(function(x){var d=$('dash');if(d)d.innerHTML='<div class="card"><div class="empty">Lỗi: '+e(x.message)+'</div></div>'})}
function delta(cur,prev){if(prev==null||period==='month')return '';if(!prev)return cur?'<div class="delta up">'+I('arrow-up-right')+'mới</div>':'<div class="s">&nbsp;</div>';var d=Math.round((cur-prev)/prev*100);return '<div class="delta '+(d>=0?'up':'down')+'">'+I(d>=0?'arrow-up-right':'arrow-down-right')+Math.abs(d)+'% '+PREV[period]+'</div>'}
function dash(S){var el=$('dash');if(!el)return;var k=S.kpi,pv=S.prev||{},rows=[],mp={};S.series.forEach(function(r){mp[r.k]=r});
  if(S.bucket==='hour'){for(var h=0;h<24;h++){var r=mp[h]||{};rows.push({n:r.n||0,u:r.u||0,t:h+'h',l:h%3===0?h+'h':''})}}
  else{var n=period==='month'?30:7,st=Date.parse(S.start)+7*3600e3;for(var i=0;i<n;i++){var d=new Date(st+i*864e5).toISOString().slice(0,10),r2=mp[d]||{},p=d.split('-');rows.push({n:r2.n||0,u:r2.u||0,t:fday(d),l:(period==='month'&&i%3)?'':p[2]+'/'+p[1]})}}
  var m=Math.max.apply(null,rows.map(function(r){return r.n}).concat([1]));
  var chart='<div class="bars">'+rows.map(function(r){return '<div class="c" title="'+e(r.t)+': '+r.n+' lượt · '+r.u+' khách"><em>'+(r.n||'')+'</em><i style="height:'+Math.round(r.n/m*150)+'px"></i><small>'+e(r.l)+'</small></div>'}).join('')+'</div>';
  var rate=k.n?Math.round(k.found/k.n*100):0;
  el.innerHTML='<div class="kpis">'+
   '<div class="kpi"><div class="l">'+I('search')+'Lượt tra</div><div class="v">'+fmt(k.n)+'</div>'+delta(k.n,pv.n)+'</div>'+
   '<div class="kpi"><div class="l">'+I('user-round')+'Khách khác nhau</div><div class="v">'+fmt(k.visitors)+'</div>'+delta(k.visitors,pv.visitors)+'</div>'+
   '<div class="kpi"><div class="l">'+I('circle-check')+'Tìm ra sản phẩm</div><div class="v">'+fmt(k.found)+'</div><div class="s">'+rate+'% số lượt</div></div>'+
   '<div class="kpi"><div class="l">'+I('circle-x')+'Mã không có</div><div class="v">'+fmt(k.n-k.found)+'</div><div class="s">khách gõ sai hoặc mã chưa có</div></div>'+
   '<div class="kpi"><div class="l">'+I('list-filter')+'Lượt bị lọc</div><div class="v">'+fmt(k.raw-k.n)+'</div><div class="s">trùng trong 30 phút hoặc bot</div></div></div>'+
   '<div class="card"><div class="ch"><h3>'+I('chart-column')+(S.bucket==='hour'?'Theo giờ hôm nay':'Theo ngày · '+PL[period])+'</h3><span class="sub">Rê chuột lên cột để xem số khách</span></div><div class="cb">'+chart+'</div></div>'+
   '<div class="grid g2"><div class="card"><div class="ch"><h3>'+I('package')+'Sản phẩm được tra nhiều nhất</h3><span class="sub">'+PL[period]+'</span></div><div class="tw">'+(S.top.length?'<table class="mc"><thead><tr><th>#</th><th>Mã</th><th>Sản phẩm</th><th class="num">Lượt</th><th class="num">Khách</th><th class="hide-m">Lần cuối</th></tr></thead><tbody>'+S.top.slice(0,30).map(function(r,i){return '<tr><td class="mute">'+(i+1)+'</td><td><span class="code">'+e(r.code)+'</span></td><td class="full"><div class="ell" style="max-width:260px">'+e(r.name||r.folder_name||'')+'</div></td><td class="num b push" data-l="Lượt">'+r.n+'</td><td class="num" data-l="Khách">'+r.u+'</td><td class="mute sm hide-m">'+vnTime(r.last)+'</td></tr>'}).join('')+'</tbody></table>':'<div class="empty">Chưa có lượt tra nào trong khoảng này.</div>')+'</div></div>'+
   '<div><div class="card"><div class="ch"><h3>'+I('circle-x')+'Mã khách tra nhưng không có</h3></div><div class="tw">'+(S.missed.length?'<table><thead><tr><th>Mã</th><th class="num">Lượt</th><th>Lần cuối</th></tr></thead><tbody>'+S.missed.map(function(r){return '<tr><td><span class="code">'+e(r.code)+'</span></td><td class="num">'+r.n+'</td><td class="mute sm">'+vnTime(r.last)+'</td></tr>'}).join('')+'</tbody></table>':'<div class="empty">Không có.</div>')+'</div></div>'+
   '<div class="card"><div class="ch"><h3>'+I('calendar-days')+'Theo tuần</h3><span class="sub">Thứ Hai – Chủ nhật · giữ '+S.retention_days+' ngày</span></div><div class="tw">'+(S.weeks.length?'<table><thead><tr><th>Tuần từ</th><th class="num">Lượt</th><th class="num">Khách</th></tr></thead><tbody>'+S.weeks.map(function(w){return '<tr><td>'+fday(w.k,true)+'</td><td class="num b">'+(w.n||0)+'</td><td class="num">'+(w.u||0)+'</td></tr>'}).join('')+'</tbody></table>':'<div class="empty">Chưa có dữ liệu.</div>')+'</div></div></div></div>'+
   '<div class="card"><div class="ch"><h3>'+I('clock')+'Nhật ký tra cứu gần nhất</h3><button class="btn sm dng" onclick="resetStats()">'+I('trash-2')+'Xoá toàn bộ dữ liệu thống kê</button></div><div class="tw" style="max-height:440px">'+(S.recent.length?'<table class="mc"><thead><tr><th>Thời gian</th><th>Mã</th><th>Sản phẩm</th><th class="hide-m">Khách</th><th class="hide-m">Nguồn</th><th>Tính lượt</th></tr></thead><tbody>'+S.recent.map(function(r){return '<tr><td class="mute sm">'+vnTime(r.at)+'</td><td><span class="code">'+e(r.code)+'</span></td><td class="full"><div class="ell" style="max-width:280px">'+(r.found?(r.name?e(r.name):'<span class="mute">(chưa đặt tên)</span>'):'<span class="mute">Không có mã này</span>')+'</div></td><td class="mute sm hide-m">'+(r.v?'#'+e(r.v):'—')+'</td><td class="mute sm hide-m">'+e(r.source==='go'?'Link /go':r.source==='search'?'Trang tra mã':r.source==='recent'?'Danh sách vừa đăng':(r.source||''))+'</td><td class="push">'+(r.bot?'<span class="badge">Bot</span>':r.counted?'<span class="badge ok">Có</span>':'<span class="badge warn">Trùng</span>')+'</td></tr>'}).join('')+'</tbody></table>':'<div class="empty">Chưa có lượt tra nào.</div>')+'</div></div>';icons()}
function resetStats(){ask('Xoá toàn bộ dữ liệu thống kê?','Mọi lượt tra cứu đã ghi sẽ bị xoá và bộ đếm quay về 0. Không hoàn tác được.','Xoá dữ liệu',true).then(function(ok){if(!ok)return;api('/stats/reset',{method:'POST',body:'{}'}).then(function(r){toast('Đã xoá '+r.deleted+' lượt');load(true)}).catch(function(x){toast(x.message,1)})})}

/* ---------- Facebook ---------- */
var EXPLORER='https://developers.facebook.com/tools/explorer/';
function vFacebook(v){v.innerHTML=head('Facebook','Tự bình luận link Shopee vào Reel khoảng 10 phút sau khi video lên (Worker kiểm tra mỗi 10 phút).','<button class="btn" onclick="render()">'+I('refresh-cw')+'Làm mới</button>')+'<div id="fbv"><div class="skel">Đang tải…</div></div>';
  api('/fb').then(function(F){FB=F;fbView(F)}).catch(function(x){var d=$('fbv');if(d)d.innerHTML='<div class="card"><div class="empty">Lỗi: '+e(x.message)+'</div></div>'})}
function fbView(F){var el=$('fbv');if(!el)return;var lr=F.last_run,log=F.log||[];
  var st='<div class="kpis">'+kpi('message-square-text','Kết nối',F.connected?'<span style="font-size:17px">'+e(F.page_name||F.page_id)+'</span>':'<span style="font-size:17px;color:var(--bad)">Chưa kết nối</span>',F.connected?'Page ID '+e(F.page_id):'Làm theo hướng dẫn bên dưới')+
   kpi('shield-check','Token',F.connected?'<span style="font-size:17px">'+(F.expires==='never'?'Không hết hạn':'Hết hạn '+vnTime(F.expires))+'</span>':'—',F.connected?(F.scopes||[]).filter(function(s){return /^pages_/.test(s)}).length+' quyền Page':'')+
   kpi('send','Đã bình luận',fmt(log.length),'bài gần nhất')+
   kpi('clock','Lần chạy gần nhất',lr?'<span style="font-size:17px">'+vnTime(lr.at)+'</span>':'<span style="font-size:17px">—</span>',lr?('Bài ngày '+fday(lr.day)+' · '+lr.commented+' bình luận'+(lr.missing?' · '+lr.missing+' không thấy Reel':'')+(lr.errors?' · '+lr.errors+' lỗi':'')):'')+'</div>';
  var lg='<div class="card"><div class="ch"><h3>'+I('send')+'Bình luận đã đăng</h3><span class="sub">Mỗi bài chỉ bình luận 1 lần</span></div><div class="tw" style="max-height:460px">'+(log.length?'<table class="mc"><thead><tr><th>Ngày đăng</th><th>Mã</th><th>Nội dung bình luận</th><th>Lúc bình luận</th><th></th></tr></thead><tbody>'+log.map(function(r){return '<tr><td class="b">'+fday(r.day)+' <span class="mute sm">'+e(r.slot||'')+'</span></td><td>'+(r.ref_type==='collection'?I('layers')+' ':'')+'<span class="code">'+e(r.code||'')+'</span></td><td class="full"><div class="ell sm" style="max-width:380px" title="'+e(r.message)+'">'+e((r.message||'').replace(/\n/g,' · '))+'</div></td><td class="mute sm push">'+vnTime(r.created_at)+'</td><td><a class="btn ic sm" target="_blank" rel="noopener" title="Mở Reel" href="https://www.facebook.com/reel/'+e(r.fb_video_id)+'">'+I('external-link')+'</a></td></tr>'}).join('')+'</tbody></table>':'<div class="empty">Chưa có bình luận nào.</div>')+'</div></div>';
  var run=F.connected?'<div class="card"><div class="ch"><h3>'+I('play')+'Chạy thủ công</h3><span class="sub">Để trống ngày = bài hôm qua · bình thường không cần chạy tay</span></div><div class="cb"><div class="row"><input id="fbd" class="inp" type="date"><button class="btn" onclick="fbRun(true)">'+I('eye')+'Xem trước (không đăng)</button><button class="btn pri" onclick="fbRun(false)">'+I('send')+'Bình luận ngay</button></div><div id="fbo" style="margin-top:12px"></div></div></div>':'';
  var con='<div class="card"><details'+(F.connected?'':' open')+'><summary class="ch"><h3>'+I('link')+(F.connected?'Kết nối lại / đổi Page':'Kết nối Page (làm 1 lần)')+'</h3>'+I('chevron-down')+'</summary><div class="cb">'+
   '<div class="steps" style="margin-bottom:16px"><div class="step"><div><b>Tạo ứng dụng Meta</b> (nếu chưa có): loại Doanh nghiệp, use case <i>Manage everything on your Page</i>. Thêm quyền <code>pages_read_engagement</code>, <code>pages_manage_engagement</code>, <code>pages_read_user_content</code>, đặt link chính sách quyền riêng tư <code>'+e(location.origin)+'/privacy</code> rồi bấm Publish. <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener">Mở danh sách ứng dụng '+I('external-link')+'</a></div></div>'+
   '<div class="step"><div><b>Tạo token</b> trong Graph API Explorer: chọn ứng dụng, thêm 4 quyền <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>pages_manage_engagement</code>, <code>pages_read_user_content</code>, bấm Generate Access Token, chọn Page. <a href="'+EXPLORER+'" target="_blank" rel="noopener">Mở Graph API Explorer '+I('external-link')+'</a></div></div>'+
   '<div class="step"><div><b>Dán token, App ID và App Secret</b> bên dưới. Có App ID + App Secret thì token được đổi sang loại không hết hạn; App Secret không được lưu lại.</div></div></div>'+
   '<div class="field"><label>Access token</label><input id="fbt" class="inp" style="width:100%" type="password" placeholder="EAA…" autocomplete="off"></div>'+
   '<div class="grid g3"><div class="field"><label>App ID</label><input id="fba" class="inp" style="width:100%" autocomplete="off"></div><div class="field"><label>App Secret</label><input id="fbs" class="inp" style="width:100%" type="password" autocomplete="off"></div><div class="field"><label>Page ID <span class="mute" style="font-weight:400">(nếu quản lý nhiều Page)</span></label><input id="fbp" class="inp" style="width:100%" autocomplete="off"></div></div>'+
   '<div class="row"><button class="btn pri" onclick="fbSave()">'+I('shield-check')+'Lưu và kiểm tra token</button>'+(F.connected?'<button class="btn dng" onclick="fbDisconnect()">'+I('x')+'Ngắt kết nối</button>':'')+'</div></div></details></div>';
  el.innerHTML=st+(F.connected?'<div class="grid g2"><div>'+lg+'</div><div>'+run+con+'</div></div>':con);icons()}
function fbSave(){var b={token:$('fbt').value.trim(),app_id:$('fba').value.trim(),app_secret:$('fbs').value.trim(),page_id:$('fbp').value.trim()};
  if(!b.token){toast('Dán token trước nhé',1);return}toast('Đang kiểm tra token…');
  api('/fb',{method:'PUT',body:JSON.stringify(b)}).then(function(F){toast('Đã kết nối '+(F.page_name||F.page_id));render()}).catch(function(x){toast(x.message,1)})}
function fbDisconnect(){ask('Ngắt kết nối Facebook?','Worker sẽ ngừng tự bình luận link cho tới khi bạn kết nối lại.','Ngắt kết nối',true).then(function(ok){if(ok)api('/fb',{method:'PUT',body:JSON.stringify({disconnect:true})}).then(function(){toast('Đã ngắt kết nối');render()}).catch(function(x){toast(x.message,1)})})}
function fbRun(dry){var d=$('fbd').value,o=$('fbo');
  (dry?Promise.resolve(true):ask('Bình luận thật lên Facebook?','Worker sẽ đăng bình luận link vào các Reel của ngày '+(d?fday(d,true):'hôm qua')+'. Bài đã bình luận rồi sẽ được bỏ qua.','Bình luận ngay')).then(function(ok){if(!ok)return;
  o.innerHTML='<div class="mute">'+I('loader-circle')+' Đang chạy…</div>';icons();
  api('/fb/comment',{method:'POST',body:JSON.stringify({day:d||undefined,dry:dry})}).then(function(r){
   var h='<div class="note'+(dry?'':' ')+'" style="margin-bottom:10px">'+I(dry?'eye':'circle-check')+'<div>'+(dry?'<b>Xem trước</b> — chưa đăng gì. ':'<b>Đã chạy.</b> ')+'Bài ngày '+fday(r.day,true)+' · Page '+e(r.page)+(r.already?' · '+r.already+' bài đã bình luận từ trước':'')+'</div></div>';
   h+=r.commented.map(function(c){return '<div style="margin-bottom:10px"><div class="row sm" style="margin-bottom:4px">'+(c.ref_type==='post'?'<span class="code">'+e(c.code)+'</span>':I('layers')+'<span class="code">'+e(c.code)+'</span>')+'<span class="mute">'+e(c.slot)+' · khớp theo '+(c.how==='caption'?'caption':'giờ đăng')+'</span>'+(dry?'':'<span class="badge ok">Đã đăng</span>')+'</div><pre class="pre">'+e(c.message)+'</pre></div>'}).join('');
   if(r.missing.length)h+='<div class="note warn" style="margin-bottom:8px">'+I('circle-alert')+'<div>Không tìm thấy Reel cho: '+r.missing.map(function(m){return (m.ref_type==='post'?'mã ':'bộ sưu tập ')+e(m.code)+' ('+e(m.slot)+')'}).join(', ')+'</div></div>';
   if(r.errors.length)h+='<div class="note warn">'+I('circle-alert')+'<div>'+r.errors.map(function(x){return e(x.code)+': '+e(x.error)}).join('<br>')+'</div></div>';
   if(!r.commented.length&&!r.missing.length&&!r.errors.length)h+='<div class="mute">Không có bài nào cần bình luận.</div>';
   o.innerHTML=h;icons();if(!dry)api('/fb').then(function(F){FB=F;fbView(F)});
  }).catch(function(x){o.innerHTML='<div class="note warn">'+I('circle-alert')+'<div>'+e(x.message)+'</div></div>';icons()})})}

/* ---------- Cài đặt ---------- */
function vSettings(v){var s=D.settings,pl=function(id,k,l,d){return '<div class="opt"><div><b>'+l+'</b><span>'+d+'</span></div><label class="sw"><input type="checkbox" id="'+id+'"'+(s.platforms.indexOf(k)>=0?' checked':'')+'><span></span></label></div>'};
  v.innerHTML=head('Cài đặt','Thay đổi được áp dụng từ lần Claude chạy kế tiếp. Bài đã dựng hoặc đã hẹn đăng giữ nguyên giờ cũ.','<button class="btn pri" onclick="saveSettings()">'+I('check')+'Lưu cài đặt</button>')+
  '<div class="grid g2"><div>'+
  '<div class="card"><div class="ch"><h3>'+I('calendar-clock')+'Lịch đăng</h3></div><div class="cb">'+
   '<div class="field"><label>Số video mỗi ngày</label><input id="vpd" class="inp" type="number" min="0" max="10" value="'+s.videos_per_day+'" style="width:110px"><div class="hint">Dùng N khung giờ đầu tiên bên dưới, mỗi khung 1 video.</div></div>'+
   '<div class="field"><label>Khung giờ đăng</label><input id="pt" class="inp" style="width:100%" value="'+e(s.post_times.join(', '))+'"><div class="hint">Cách nhau bằng dấu phẩy, giờ Việt Nam. <code>07:00-08:00</code> = đăng ngẫu nhiên trong khung; <code>19:30</code> = giờ cố định.</div></div>'+
  '</div></div>'+
  '<div class="card"><div class="ch"><h3>'+I('layers')+'Video bộ sưu tập</h3></div><div class="cb">'+
   '<div class="grid" style="grid-template-columns:1fr 1fr"><div class="field"><label>Cứ mấy ngày 1 video</label><input id="ce" class="inp" type="number" min="0" max="14" value="'+(s.collection_every||0)+'" style="width:110px"><div class="hint">0 = tắt · 1 = mỗi ngày · 2 = cách ngày</div></div>'+
   '<div class="field"><label>Bắt đầu từ ngày</label><input id="ca" class="inp" type="date" value="'+e(s.collection_anchor||'')+'"></div></div>'+
   '<div class="hint mute sm">Ngày có video bộ sưu tập, video này thay video đơn ở khung giờ cuối cùng.</div></div></div>'+
  '</div><div>'+
  '<div class="card"><div class="ch"><h3>'+I('send')+'Nền tảng đăng</h3></div><div class="cb">'+pl('ptt','tiktok','TikTok','Video')+pl('pfb','facebook','Facebook Reels','Video, tự bình luận link sau khoảng 10 phút')+pl('pth','threads','Threads','4 ảnh cắt từ video + link ở trả lời')+'</div></div>'+
  '<div class="card"><div class="ch"><h3>'+I('pause')+'Tạm dừng</h3></div><div class="cb"><div class="opt"><div><b>Tạm dừng làm và đăng video</b><span>Claude vẫn đồng bộ sản phẩm nhưng không tạo bài mới.</span></div><label class="sw"><input type="checkbox" id="pause"'+(s.paused?' checked':'')+'><span></span></label></div></div></div>'+
  '<div class="card"><div class="ch"><h3>'+I('mic')+'Giọng đọc ElevenLabs</h3><span class="sub">Video đơn = review giọng Adam</span></div><div class="cb" id="elc"><div class="mute">Đang kiểm tra…</div></div></div>'+
  '<div class="card"><div class="ch"><h3>'+I('lock')+'Đổi mật khẩu</h3></div><div class="cb"><div class="field"><label>Mật khẩu hiện tại</label><input id="pw0" class="inp" type="password" style="width:100%" autocomplete="current-password"></div><div class="field"><label>Mật khẩu mới</label><input id="pw1" class="inp" type="password" style="width:100%" autocomplete="new-password"><div class="hint">Tối thiểu 10 ký tự. Đổi xong sẽ phải đăng nhập lại.</div></div><button class="btn" onclick="changePw()">'+I('lock')+'Đổi mật khẩu</button></div></div>'+
  '</div></div>'+
  '<div class="note">'+I('info')+'<div>Claude chạy tự động mỗi ngày lúc 05:13: đồng bộ folder mới trên Drive, dự phòng bình luận link Reel còn sót, lấp đầy 10 bài sắp đăng (ưu tiên sản phẩm chưa đăng, hết thì quay vòng mã đăng lâu nhất), dựng video và hẹn đăng.</div></div>';elLoad()}
function elView(st){var el=$('elc');if(!el)return;var h='';
  if(!st.set)h='<div class="note warn" style="margin-bottom:12px">'+I('circle-alert')+'<div>Chưa có key: lịch chạy sẽ không dựng được video review (bài bị đánh dấu Lỗi).</div></div>';
  else if(!st.ok)h='<div class="note warn" style="margin-bottom:12px">'+I('circle-alert')+'<div>Key lỗi: '+e(st.error)+'</div></div>';
  else{var left=st.limit-st.used,per=600;h=opt('Gói',e(st.tier||''))+opt('Đã dùng',fmt(st.used)+' / '+fmt(st.limit)+' ký tự')+opt('Còn lại','<b'+(left<per*3?' style="color:var(--bad)"':'')+'>'+fmt(left)+' ký tự</b> · khoảng '+Math.max(0,Math.floor(left/per))+' video')+(st.reset?opt('Làm mới quota',vnTime(st.reset)):'')+'<div style="height:12px"></div>'}
  h+='<div class="field"><label>'+(st.set?'Đổi key':'API key')+'</label><input id="elk" class="inp" type="password" style="width:100%" autocomplete="off" placeholder="sk_…"><div class="hint">Lấy ở elevenlabs.io → Developers → API Keys. Key chỉ lưu trên server, không hiện lại.</div></div><div class="row"><button class="btn pri" onclick="elSave()">'+I('shield-check')+'Lưu và kiểm tra</button>'+(st.set?'<button class="btn dng" onclick="elRemove()">'+I('x')+'Xoá key</button>':'')+'</div>';
  el.innerHTML=h;icons()}
function elLoad(){api('/elevenlabs').then(elView).catch(function(x){var el=$('elc');if(el)el.innerHTML='<div class="mute">Lỗi: '+e(x.message)+'</div>'})}
function elSave(){var k=$('elk').value.trim();if(!k){toast('Dán key trước nhé',1);return}api('/elevenlabs',{method:'PUT',body:JSON.stringify({key:k})}).then(function(st){toast('Đã lưu key ElevenLabs');elView(st)}).catch(function(x){toast(x.message,1)})}
function elRemove(){ask('Xoá key ElevenLabs?','Lịch chạy sẽ không dựng được video review cho tới khi có key mới.','Xoá key',true).then(function(ok){if(ok)api('/elevenlabs',{method:'PUT',body:JSON.stringify({remove:true})}).then(function(st){toast('Đã xoá key');elView(st)}).catch(function(x){toast(x.message,1)})})}
function saveSettings(){var pl=[];if($('ptt').checked)pl.push('tiktok');if($('pfb').checked)pl.push('facebook');if($('pth').checked)pl.push('threads');
  api('/settings',{method:'PUT',body:JSON.stringify({videos_per_day:Number($('vpd').value),post_times:$('pt').value.split(',').map(function(x){return x.trim()}).filter(Boolean),platforms:pl,paused:$('pause').checked,collection_every:Number($('ce').value),collection_anchor:$('ca').value||undefined})})
  .then(function(){toast('Đã lưu cài đặt');load(true)}).catch(function(x){toast(x.message,1)})}
function changePw(){api('/password',{method:'POST',body:JSON.stringify({current:$('pw0').value,next:$('pw1').value})}).then(function(){toast('Đã đổi mật khẩu, đăng nhập lại nhé');setTimeout(function(){location.href='/login'},1200)}).catch(function(x){toast(x.message,1)})}
function replan(){ask('Chọn lại video hôm nay?','Các bài hôm nay chưa dựng sẽ được chọn sản phẩm khác. Bài đã dựng hoặc đã hẹn giữ nguyên.','Chọn lại').then(function(ok){if(ok)api('/replan',{method:'POST',body:JSON.stringify({day:D.today.day})}).then(function(){toast('Đã chọn lại');load(true)}).catch(function(x){toast(x.message,1)})})}
nav();load();`;

export function adminPage() {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quản lý · Diệp Lam Affiliate</title><meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${FONT}">
<style>${CSS}</style><script src="${LUCIDE}"></script></head><body>
<div class="app"><aside class="side"><div class="logo"><div class="mk">DL</div><div><b>Diệp Lam</b><span>Video affiliate</span></div></div>
<div id="nav" style="display:contents"></div>
<div class="foot"><a class="nav" href="/logout"><i data-lucide="log-out"></i><span>Đăng xuất</span></a></div></aside>
<main class="main" id="view"><div class="skel">Đang tải…</div></main></div><div id="toast"></div>
<script>${JS}</script></body></html>`;
}

export function loginPage(msg) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Đăng nhập · Diệp Lam Affiliate</title><meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${FONT}">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f5f4;font-family:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1d1a1b;-webkit-font-smoothing:antialiased}
form{background:#fff;border:1px solid #eae7e5;border-radius:16px;padding:28px;width:min(360px,92vw);box-shadow:0 1px 3px rgba(20,10,15,.06),0 12px 32px rgba(20,10,15,.06)}
.mk{width:40px;height:40px;border-radius:11px;background:#963E52;color:#fff;display:grid;place-items:center;font-weight:700;margin-bottom:16px}
h1{margin:0 0 4px;font-size:20px}p{margin:0 0 20px;color:#8b8385;font-size:14px}label{display:block;font-weight:600;font-size:13px;margin-bottom:6px}
input{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border:1px solid #eae7e5;border-radius:10px;outline:none}input:focus{border-color:#b2556a;box-shadow:0 0 0 3px #f8ecef}
button{margin-top:14px;width:100%;border:0;border-radius:10px;padding:11px;background:#963E52;color:#fff;font:inherit;font-weight:600;cursor:pointer}button:hover{background:#b2556a}
.e{color:#b42318;font-size:13px;margin-top:12px;min-height:1em}</style></head><body>
<form method="post" action="/login"><div class="mk">DL</div><h1>Đăng nhập</h1><p>Trang quản lý video affiliate Diệp Lam</p>
<label for="pw">Mật khẩu</label><input id="pw" type="password" name="password" autocomplete="current-password" autofocus required>
<button type="submit">Đăng nhập</button><div class="e">${esc(msg)}</div></form></body></html>`;
}
