// Runs every sample site. Words, menu and hours come from each site's data.js.
{
const {T,M}=D;
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],dlg=$('#dlg');
let L='en';const q={};const flat=M.flatMap((c,i)=>c[2].map((x,j)=>({id:i+'-'+j,x})));
try{if(localStorage.getItem('sample-lang')==='ar')L='ar'}catch{}
const sum=()=>flat.reduce((a,{id,x})=>[a[0]+(q[id]||0),a[1]+(q[id]||0)*x[4]],[0,0]);
function bar(){const [n,p]=sum();$('#bar').hidden=!n;$('#bar b').textContent=T[L].items(n)+' · '+T[L].cur(p)}
function count(){all('.step').forEach(s=>{const n=q[s.dataset.id]||0;s.classList.toggle('zero',!n);s.querySelector('output').textContent=n;if(D.once){const b=s.querySelector('.p');b.textContent=n?'✓':'+';b.setAttribute('aria-pressed',!!n)}});bar()}
function status(){const h=+new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'Asia/Dubai'}).format(new Date()),[o,c]=D.open,on=o<c?h>=o&&h<c:h>=o||h<c;$('#status').classList.toggle('on',on);$('#status span').textContent=on?T[L].open:T[L].shut}
function draw(){const a=L==='ar',t=T[L],r=document.documentElement;r.lang=L;r.dir=a?'rtl':'ltr';all('[data-t]').forEach(e=>e.textContent=t[e.dataset.t]);$('#lang').textContent=t.lang;$('#lang').lang=a?'en':'ar';
$('#cols').innerHTML=M.map((c,i)=>`<section class="cat"><h3>${c[+a]}</h3><ul>${c[2].map((x,j)=>`<li><span><b>${x[+a]}</b>${x[2+a]?`<small>${x[2+a]}</small>`:''}</span><span class="price">${t.each(x[4])}</span><span class="step" data-id="${i}-${j}"><button type="button" class="m" aria-label="${a?'إزالة':'Remove'} ${x[+a]}">−</button><output></output><button type="button" class="p" aria-label="${a?'إضافة':'Add'} ${x[+a]}">+</button></span></li>`).join('')}</ul></section>`).join('');count();status()}
function show(h,m,w){dlg.querySelector('h2').textContent=h;dlg.querySelector('.msg').textContent=m;dlg.querySelector('.why').textContent=w;dlg.showModal()}
$('#cols').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const s=b.closest('.step'),id=s.dataset.id;q[id]=D.once?+!q[id]:Math.max(0,(q[id]||0)+(b.classList.contains('p')?1:-1));count();if(!q[id])s.querySelector('.p').focus()});
$('#lang').addEventListener('click',()=>{L=L==='en'?'ar':'en';try{localStorage.setItem('sample-lang',L)}catch{}draw()});
$('#view').addEventListener('click',()=>{const t=T[L],a=+(L==='ar');show(t.yours,t.hi+'\n'+flat.filter(f=>q[f.id]).map(f=>D.once?'- '+f.x[a]:`${q[f.id]} × ${f.x[a]}`).join('\n')+`\n${t.tot}: ${t.cur(sum()[1])}`,t.whyO)});
all('[data-demo]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.demo;show(T[L][k],T[L][k+'M'],T[L].why)}));
$('#close').addEventListener('click',()=>dlg.close());
draw();setInterval(status,60000);
}
