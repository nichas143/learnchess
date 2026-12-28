// Finds fresh positions for a theme: random material on natural pawn skeletons, a rule for the theme, then the engine.
// node find.js <theme> <seconds> [seed]
const {Chess}=require('chess.js'),E=require('./engine.js');
const theme=process.argv[2],end=Date.now()+1000*(process.argv[3]||40);let seed=+(process.argv[4]||1);
const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},pick=a=>a[Math.floor(rnd()*a.length)];
const V={p:1,n:3,b:3,r:5,q:9,k:100},op=c=>c==='w'?'b':'w',F='abcdefgh';
const all=[];for(const f of F)for(let r=1;r<9;r++)all.push(f+r);
const SETS={qfork:[['q','r'],['q','n'],['q','b'],['q','r','n'],['q','b','n']],nfork:[['n','r'],['n','q'],['n','r','b'],['n','q','r'],['n','b','r']],small:[['r','b'],['r','n'],['b','n'],['r','b','n'],['r','r']],
 pin:[['r','b'],['b','q'],['r','n'],['q','r','b'],['r','b','n']],capture:[['r','b','n'],['r','n'],['b','n','q'],['r','r','b'],['q','n','r']],chase:[['r','b'],['r','n'],['b','n'],['r','b','n']],disco:[['r','b'],['r','n'],['q','b'],['b','n','r'],['q','n','r']],
 mate2:[['q','r'],['q','n'],['q','b'],['r','r'],['r','n','b'],['q','r','b']],mate2r:[['r','r'],['r','n'],['r','b'],['r','r','n'],['r','b','n']],defmate:[['q','b'],['q','r'],['q','n'],['q','r','b']]};
function position(){const b={},put=(s,p)=>{if(b[s])return false;b[s]=p;return true};
  const wk=pick(['g1','g1','h1','c1']),bk=pick(theme.startsWith('mate')?['g8','h8','h8','g8','c8','b8','f8']:['g8','g8','h8','c8','e8']);put(wk,'K');put(bk,'k');
  const kingPawns=(k,w)=>{const i=F.indexOf(k[0]),near=i<4?'abc':i===4?'efg':'fgh';for(const f of near)if(rnd()<.85)put(f+(w?(rnd()<.8?2:3):(rnd()<.8?7:6)),w?'P':'p');for(const f of F)if(!near.includes(f)&&rnd()<.35)put(f+(w?pick([2,3,4]):pick([5,6,7])),w?'P':'p')};
  kingPawns(wk,1);kingPawns(bk,0);
  const set=pick(SETS[theme]),opp=theme==='defmate'||rnd()<.5?set:set.map(p=>p==='n'?'b':p==='b'?'n':p);
  for(const[c,ps]of[['w',set],['b',opp]])for(const p of ps){let s,n=0;do{s=pick(all);const r=+s[1];if(p!=='x'&&rnd()<.4)s=s[0]+(c==='w'?Math.min(r,5):Math.max(r,4))}while(!put(s,c==='w'?p.toUpperCase():p)&&n++<9)}
  let o=[];for(let r=8;r;r--){let e=0,s='';for(const f of F){const p=b[f+r];if(!p)e++;else{if(e)s+=e;e=0;s+=p}}o.push(s+(e||''))}
  const f=o.join('/');const cnt=x=>(f.match(new RegExp(x,'g'))||[]).length;if(Math.abs(cnt('P')-cnt('p'))>1||cnt('P')+cnt('p')<6)return null;return f+' w - - 0 1'}
const load=f=>{const c=new Chess();c.load(f,{skipValidation:true});return c},uci=m=>m.from+m.to+(m.promotion||'');
const mv=c=>c.moves({verbose:true}),flip=c=>{const p=c.fen().split(' ');p[1]=op(p[1]);p[3]='-';return load(p.join(' '))};
const pcs=(c,col)=>c.board().flat().filter(p=>p&&p.color===col);
const prot=(c,s,col)=>c.attackers(s,col).length>0;
function ray(a,b){const x=Math.sign(F.indexOf(b[0])-F.indexOf(a[0])),y=Math.sign(b[1]-a[1]);let s=a,o=[];for(;;){const i=F.indexOf(s[0])+x,r=+s[1]+y;if(i<0||i>7||r<1||r>8)return o;s=F[i]+r;o.push(s)}}
const lineTo=(a,b)=>a[0]===b[0]||a[1]===b[1]||Math.abs(F.indexOf(a[0])-F.indexOf(b[0]))===Math.abs(a[1]-b[1]);
const mate1=c=>mv(c).filter(m=>m.san.endsWith('#'));
// targets a piece on s hits: the king, dearer pieces, loose pieces
const hits=(c,s,me)=>{const p=c.get(s);return pcs(c,op(me)).filter(t=>t.type!=='p'&&c.attackers(t.square,me).includes(s)&&(t.type==='k'||V[t.type]>V[p.type]||!prot(c,t.square,op(me))))};
const safe=(c,m)=>!mv(c).some(x=>x.to===m.to&&x.captured);
function motif(c){const out=[];
  if(theme==='mate2'||theme==='mate2r'||theme==='defmate')return null;
  for(const m of mv(c)){const d=load(c.fen());d.move(m);const T={qfork:'q',nfork:'n',small:'rbpk'}[theme];
    if(T){if(!T.includes(m.piece)||m.captured||!safe(d,m))continue;const h=hits(d,m.to,'w');let n=h.length;if(theme==='qfork'&&n===1&&!d.isCheck()&&mate1(flip(d)).some(x=>x.from===m.to))n=2;if(n>1)out.push(m)}
    else if(theme==='pin'){if(!'rbq'.includes(m.piece)||m.captured||d.isCheck()||!safe(d,m))continue;
      for(const t of pcs(d,'b')){if('pkq'.includes(t.type)&&t.type!=='q'||!lineTo(m.to,t.square)||!d.attackers(t.square,'w').includes(m.to))continue;const r=ray(m.to,t.square),i=r.indexOf(t.square),b=r.slice(i+1).find(s=>d.get(s));const q=b&&d.get(b);if(q&&q.color==='b'&&V[q.type]>V[t.type]&&V[q.type]>=9)out.push(m)}}
    else if(theme==='disco'){if(m.captured||m.piece==='p'||!safe(d,m))continue;const me=pcs(d,'w').filter(p=>'rbq'.includes(p.type)&&p.square!==m.to);
      for(const p of me)for(const t of hits(d,p.square,'w'))if(!c.attackers(t.square,'w').includes(p.square)&&ray(p.square,t.square).includes(m.from)&&lineTo(p.square,m.from)&&hits(d,m.to,'w').some(x=>x.square!==t.square))out.push(m)}
    else if(theme==='capture'){if(!m.captured||m.captured==='p')continue;const rec=mv(d).filter(x=>x.to===m.to&&x.captured);if(!rec.length||V[m.captured]-V[m.piece]>0)continue;
      if(pcs(c,'b').some(t=>t.type!=='p'&&t.type!=='k'&&t.square!==m.to&&c.attackers(t.square,'w').length&&c.attackers(t.square,'b').length===1&&c.attackers(t.square,'b')[0]===m.to))out.push(m)}
    else if(theme==='chase'){if(m.captured||d.isCheck()||!safe(d,m))continue;for(const x of pcs(d,'b')){if('pk'.includes(x.type)||!d.attackers(x.square,'w').includes(m.to)||c.attackers(x.square,'w').length)continue;if(!(V[x.type]>V[m.piece]||!prot(d,x.square,'b')))continue;
      if(hits(d,m.to,'w').length>1)continue;if(pcs(d,'b').some(t=>!'pk'.includes(t.type)&&t.square!==x.square&&d.attackers(t.square,'w').filter(s=>s!==m.to).length&&d.attackers(t.square,'b').length===1&&d.attackers(t.square,'b')[0]===x.square))out.push(m)}}
  }return [...new Set(out.map(uci))]}
(async()=>{const seen=new Set();let n=0,k=0;while(Date.now()<end&&k<40){const f=position();if(!f)continue;n++;const c=load(f);if(c.isCheck()||c.isAttacked(pcs(c,'b').find(p=>p.type==='k').square,'w'))continue;
  let ms=motif(c);if(ms&&!ms.length)continue;if(ms===null){if(theme==='defmate'){const t=mate1(flip(c));if(!t.length||mate1(c).length)continue}else{ // some check that leaves few replies
      if(mate1(c).length)continue;if(!mv(c).some(m=>/\+/.test(m.san)))continue}}
  else if(mate1(c).length||mate1(flip(c)).length)continue;
  const quick=await E.search(f,{depth:7,lines:2});if(!quick[1])continue;const ok=r=>{const[a,b]=r;if(theme.startsWith('mate'))return a.score===9998&&b.score<9000&&b.score!==9998;
    if(theme==='defmate')return a.score>-120&&a.score<900&&b.score<-400;return ms.includes(a.uci)&&a.score>230&&a.score<1200&&a.score-b.score>170};
  if(!ok(quick))continue;const r=await E.search(f,{depth:13,lines:2});if(!r[1]||!ok(r))continue;
  const g=load(f),san=[];for(const u of r[0].line.slice(0,5)){try{san.push(g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san)}catch{break}}
  k++;console.log([f.replace(' w - - 0 1',''),r[0].score,r[1].score,san.join(' ')].join(' | '))}
 console.error(theme,n,'tried',k,'found');E.quit()})();
