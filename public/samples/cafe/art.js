{const $=s=>document.querySelector(s);
$('#aw').innerHTML=[...Array(10)].map((_,i)=>`<path d="M${i*62} 0h62v64a31 31 0 0 1-62 0z" fill="${i%2?'#fff':'#cf2323'}"/>`).join('')+'<path d="M0 0h620v14H0z" fill="#0d2b2b" opacity=".25"/>';
$('#fl').innerHTML=[[490,262,1.15],[548,206,1.3],[592,132,1.1],[520,300,.8]].map(([x,y,s])=>`<g transform="translate(${x} ${y}) scale(${s})">${[0,72,144,216,288].map(a=>`<path d="M0 0C-20-10-18-36 0-38C18-36 20-10 0 0z" fill="${a===0?'#ff7a5c':'#e0302a'}" transform="rotate(${a})"/>`).join('')}<circle r="6" fill="#ffd23f"/></g>`).join('');
}
