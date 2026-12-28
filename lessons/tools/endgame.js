// Finds endgame positions where exactly one move (or one idea) wins or holds.
// node endgame.js <pawn|race|tempo|break|rvp|qvp|rook> <seconds> [seed]
const {Chess}=require('chess.js'),E=require('./engine.js');
const type=process.argv[2],end=Date.now()+1000*(process.argv[3]||40);let seed=+(process.argv[4]||1);
const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},pick=a=>a[Math.floor(rnd()*a.length)],F='abcdefgh';
const all=[];for(const f of F)for(let r=1;r<9;r++)all.push(f+r);
const D=(a,b)=>Math.max(Math.abs(F.indexOf(a[0])-F.indexOf(b[0])),Math.abs(a[1]-b[1]));
function place(){const b={},put=(s,p)=>{if(!s||b[s]||(/p/i.test(p)&&'18'.includes(s[1])))return false;b[s]=p;return true},any=(p,t=()=>1)=>{for(let i=0;i<40;i++){const s=pick(all);if(t(s)&&put(s,p))return s}return null};
 let side='w';
 if(type==='pawn'||type==='race'){const n=type==='race'?pick([1,2,2]):pick([2,2,3,3,4]);
  if(type==='race'){any('P',s=>s[1]>2&&s[1]<6);any('p',s=>s[1]<7&&s[1]>3);for(let i=1;i<n;i++){any('P',s=>s[1]<5);any('p',s=>s[1]>4)}}
  else{const fs=[...F].sort(()=>rnd()-.5);let w=n,k=n;for(let i=0;i<n;i++){const f=fs[i];if(rnd()<.6){const r=pick([2,3,4]);put(f+r,'P');put(f+pick([5,6,7].filter(x=>x>r)),'p')}else{put(f+pick([2,3,4,5]),'P');put(fs[7-i]+pick([4,5,6,7]),'p')}}}
  any('K');any('k')}
 else if(type==='tempo'){const c=pick('cdef'),r=pick([4,5]);put(c+(r-1),'P');put(c+r,'p');const o=pick([...F].filter(x=>Math.abs(F.indexOf(x)-F.indexOf(c))>1));put(o+pick([2,3]),'P');put(o+pick([7,7,6,5]),'p');if(rnd()<.5){const x=pick([...F].filter(x=>x!==c&&x!==o));put(x+pick([2,3,4]),'P');if(rnd()<.6)put(x+pick([6,7,5]),'p')}const k=any('K',s=>'2345'.includes(s[1]));any('k',s=>D(s,k)===2)}
 else if(type==='break'){const o=pick([0,1,2,3,4,5]),r=pick([4,5]);for(let i=0;i<3;i++){put(F[o+i]+pick([r,r,r-1]),'P');put(F[o+i]+pick([7,7,6]),'p')}if(rnd()<.5){const f=pick([...F].filter(x=>Math.abs(F.indexOf(x)-o-1)>2));put(f+'4','P');put(f+'5','p')}const a=any('K');any('k',s=>D(s,F[o+1]+'8')>2)}
 else if(type==='rvp'){const p=any(rnd()<.5?'p':'P',s=>'234'.includes(s[1]));const white=p&&b[p]==='P';if(white){delete b[p];b[p[0]+(9-p[1])]='P';any('r');any('K',s=>D(s,p[0]+(9-p[1]))<3);any('k');side='w'}else{any('R');any('k',s=>D(s,p)<3);any('K')}}
 else if(type==='qvp'){const p=pick('bdeg'+'acfh')+'2';put(p,'p');any('Q');any('k',s=>D(s,p)<2);any('K',s=>D(s,p)>1)}
 else if(type==='rook'){const p=any('P',s=>'3456'.includes(s[1])),l=rnd()<.5;any('K',s=>D(s,p)<4);any('k',s=>D(s,p)<5);any('R');any('r');if(rnd()<.5){any('P',s=>'234'.includes(s[1]));any('p',s=>'567'.includes(s[1]))}side=rnd()<.6?'w':'b'}
 let o=[];for(let r=8;r;r--){let e=0,s='';for(const f of F){const p=b[f+r];if(!p)e++;else{if(e)s+=e;e=0;s+=p}}o.push(s+(e||''))}
 return o.join('/')+' '+side+' - - 0 1'}
const load=f=>{const c=new Chess();c.load(f,{skipValidation:true});return c};
(async()=>{let n=0,k=0;while(Date.now()<end){const f=place();const b=f.split(' ')[0];if((b.match(/k/g)||[]).length!==1||(b.match(/K/g)||[]).length!==1)continue;const c=load(f),t=c.turn(),o=t==='w'?'b':'w';const kg=x=>c.board().flat().find(p=>p&&p.type==='k'&&p.color===x).square;
  if(D(kg('w'),kg('b'))<2||c.isAttacked(kg(o),t)||c.isAttacked(kg(t),o)||c.moves().length<4)continue;n++;
  const ok=r=>{const[a,b]=r;if(!b)return false;const hold=Math.abs(a.score)<90&&b.score<-330,win=a.score>380&&b.score<130;return type==='break'?win&&a.uci[0]!==undefined&&c.get(a.uci.slice(0,2)).type==='p':hold||win};
  if(c.moves({verbose:true}).some(m=>m.captured||m.promotion))continue;
  const q=await E.search(f,{depth:8,lines:2});if(!ok(q))continue;const m=await E.search(f,{depth:14,lines:2});if(!ok(m))continue;const r=await E.search(f,{depth:19,lines:2});if(!ok(r)||r[0].uci!==m[0].uci)continue;
  const g=load(f),san=[];for(const u of r[0].line.slice(0,7)){try{san.push(g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san)}catch{break}}k++;console.log([f.replace(' - - 0 1',''),r[0].score,r[1].score,san.join(' ')].join(' | '))}
 console.error(type,n,'tried',k,'found');E.quit()})();
