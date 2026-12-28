// Finds fresh positions for a theme: random material on natural pawn skeletons, a rule for the theme, then the engine.
// node find.js <theme> <seconds> [seed]
// Theme `combo` looks for any forced win that starts with a sacrifice, trade or check, and prints what kind it is.
const {Chess}=require('chess.js'),E=require('./engine.js');
const theme=process.argv[2],end=Date.now()+1000*(process.argv[3]||40);let seed=+(process.argv[4]||1);
const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},pick=a=>a[Math.floor(rnd()*a.length)];
const V={p:1,n:3,b:3,r:5,q:9,k:100},op=c=>c==='w'?'b':'w',F='abcdefgh';
const all=[];for(const f of F)for(let r=1;r<9;r++)all.push(f+r);
const SETS={qfork:[['q','r'],['q','n'],['q','b'],['q','r','n'],['q','b','n']],nfork:[['n','r'],['n','q'],['n','r','b'],['n','q','r'],['n','b','r']],small:[['r','b'],['r','n'],['b','n'],['r','b','n'],['r','r']],
 pin:[['r','b'],['b','q'],['r','n'],['q','r','b'],['r','b','n']],capture:[['r','b','n'],['r','n'],['b','n','q'],['r','r','b'],['q','n','r']],chase:[['r','b'],['r','n'],['b','n'],['r','b','n']],disco:[['r','b'],['r','n'],['q','b'],['b','n','r'],['q','n','r']],
 mate2:[['q','r'],['q','n'],['q','b'],['r','r'],['r','n','b'],['q','r','b']],mate2r:[['r','r'],['r','n'],['r','b'],['r','r','n'],['r','b','n']],dbl:[['r','b'],['r','n'],['q','b','n'],['b','n','r'],['q','n']],pinhit:[['r','b'],['b','n'],['r','n'],['r','r','b'],['r','b','n']],matesac:[['q','r'],['q','r','b'],['q','r','n'],['r','r','n'],['q','b','n'],['r','r','b']],lure:[['q','r'],['q','r','n'],['r','b','n'],['q','r','b'],['r','r','b']],savefork:[['r','n'],['r','b'],['q','r'],['q','n'],['r','b','n']],skew:[['r','b'],['q','b'],['r','n'],['q','r'],['r','r']],unpin:[['r','b'],['r','n'],['q','n'],['q','r'],['r','b','n']],trap:[['r','b','n'],['r','n'],['r','b'],['b','n'],['q','r','n']],pinbad:[['r','b'],['q','b'],['q','r'],['r','b','n'],['q','n','r']],combo:[['q','r'],['q','r','n'],['q','r','b'],['r','r','n'],['q','b','n'],['r','b','n'],['r','r','b'],['q','n'],['r','n'],['q','r','b','n'],['q','r','r']],threat:[['q','b'],['q','n'],['q','r'],['q','r','b'],['r','n','b']],
 defmate:[['q','b'],['q','r'],['q','n'],['q','r','b']]};
// Planted themes: the skeleton of the idea is put on the board first, the rest is random.
const on=(f,r)=>f>=0&&f<8&&r>0&&r<9?F[f]+r:null,X=s=>F.indexOf(s[0]),Y=s=>+s[1];
const JUMP=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],DIAG=[[1,1],[1,-1],[-1,1],[-1,-1]],STRAIGHT=[[1,0],[-1,0],[0,1],[0,-1]];
const jump=s=>JUMP.map(([x,y])=>on(X(s)+x,Y(s)+y)).filter(Boolean),slide=(s,dirs)=>dirs.flatMap(([x,y])=>{const o=[];for(let n=1;n<8;n++){const q=on(X(s)+x*n,Y(s)+y*n);if(!q)break;o.push(q)}return o});
const reach={n:jump,b:s=>slide(s,DIAG),r:s=>slide(s,STRAIGHT),q:s=>slide(s,[...DIAG,...STRAIGHT]),k:s=>[...DIAG,...STRAIGHT].map(([x,y])=>on(X(s)+x,Y(s)+y)).filter(Boolean)};
const KING=['g8','g8','h8','f8','e8','c8','b8'];
const PLANT={
 lurefork(){const k=pick(KING),s=pick(reach.k(k)),a=pick('nnnqqbr'),x=pick(reach[a](s)),t=pick(reach[a](x)),w=pick(a==='q'?'rbn':'qrrb'),from=pick(reach[w](s)),h=pick(reach[a](x));return{[k]:'k',[t]:a==='n'||a==='b'?pick('qqr'):pick('rnb'),[from]:w.toUpperCase(),[h]:a.toUpperCase(),...(rnd()<.4?{[s]:'p'}:{})}},
 lurepiece(){const k=pick(KING),a=pick('nnnbr'),x=pick(reach[a](k)),s=pick(reach[a](x)),q=pick('qqr'),from=pick(reach[q](s)),w=pick('rrbn'),wf=pick(reach[w](s)),h=pick(reach[a](x));return{[k]:'k',[from]:q,[wf]:w.toUpperCase(),[h]:a.toUpperCase(),...(rnd()<.5?{[s]:pick('pnb')}:{})}},
 guardfork(){const k=pick(KING),a=pick('nnqqbr'),x=pick(reach[a](k)),t=pick(reach[a](x)),g=pick('nbrq'),gs=pick(reach[g](x)),y=pick(reach[g](gs)),w=pick('nbrr'),wf=pick(reach[w](y)),h=pick(reach[a](x));return{[k]:'k',[t]:a==='q'?pick('rnb'):pick('qr'),[gs]:g,[y]:w==='r'?pick('rnb'):pick('nb'),[wf]:w.toUpperCase(),[h]:a.toUpperCase()}},
 clearfork(){const k=pick(KING),a=pick('nqbr'),x=pick(reach[a](k)),t=pick(reach[a](x)),h=pick(reach[a](x)),w=pick('rbnq'.replace(a,''));const at=a!=='n'&&rnd()<.5?pick(reach[a](h)):x;return{[k]:'k',[t]:a==='q'?pick('rnb'):pick('qr'),[at]:w.toUpperCase(),[h]:a.toUpperCase()}},
 chasefork(){const k=pick(KING),k2=pick(reach.k(k)),a=pick('nnqqq'),x=pick(reach[a](k2)),t=pick(reach[a](x)),h=pick(reach[a](x));return{[k]:'k',[t]:a==='q'?pick('rnb'):pick('qr'),[h]:a.toUpperCase(),...(rnd()<.5?{[pick(all)]:pick('RBN')}:{})}},
 interfere(){const g=pick('rbqr'),gs=pick(all),q=pick(reach[g](gs)),a=pick('rqb'),as=pick(reach[a](q)),l=ray(gs,q),i=l.indexOf(q);if(i<1)return{};const z=l[pick([...Array(i).keys()])],w=pick('nbrp'),wf=w==='p'?on(X(z),Y(z)-1):pick(reach[w](z));return{[pick(KING)]:'k',[q]:pick('qrnb'),[gs]:g,[as]:a.toUpperCase(),...(wf&&!'18'.includes(wf[1])?{[wf]:w.toUpperCase()}:{})}},
 pinprep(){const k=pick(KING),L=pick('brr'),z=pick(reach[L](k)),l=ray(k,z).slice(1),d=l.find(s=>s!==z&&rnd()<.5)||l[l.length-1],w=pick('rnb'),wf=pick(reach[w](z)),qf=pick(reach.q(z)),h=d&&pick(reach[L](d));return{[k]:'k',[z]:pick('nbr'),[qf]:pick('qqr'),[wf]:w.toUpperCase(),...(h?{[h]:L.toUpperCase()}:{})}},
 magnet(){const k=pick(['g8','h8','f8','g8','h7']),s=pick(reach.k(k)),w=pick('qqrb'),wf=pick(reach[w](s));return{[k]:'k',[wf]:w.toUpperCase(),...(rnd()<.6?{[s]:'p'}:{})}}};
SETS.lurefork=SETS.lurepiece=SETS.guardfork=SETS.clearfork=SETS.chasefork=SETS.interfere=SETS.pinprep=[[],['r'],['b'],['n'],['r','n']];SETS.magnet=[['r','b'],['r','n'],['b','n'],['r','b','n'],['r','r'],['r','r','b']];
const WANT={lurefork:/magnet|lurefork/,lurepiece:/lurefork/,guardfork:/guardfork/,clearfork:/clear/,chasefork:/chasefork|aimfork/,interfere:/interfere/,pinprep:/pinprep/,magnet:/magnet|block/};
const MIX=theme==='combo'||!!PLANT[theme];
function position(){const b=PLANT[theme]?PLANT[theme]():{},put=(s,p)=>{if(b[s])return false;b[s]=p;return true};
  const has=Object.keys(b).find(s=>b[s]==='k'),wk=pick(['g1','g1','h1','c1']),bk=has||pick(theme.startsWith('mate')?['g8','h8','h8','g8','c8','b8','f8']:['g8','g8','h8','c8','e8']);put(wk,'K');if(!has)put(bk,'k');if(b[wk]!=='K'||Object.values(b).filter(p=>p==='k').length!==1||Object.keys(b).some(s=>/p/i.test(b[s])&&'18'.includes(s[1])))return null;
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
// pieces of col that shield their king
const pinned=(c,col)=>{const k=pcs(c,col).find(p=>p.type==='k').square;return pcs(c,col).filter(p=>{if(p.type==='k')return false;const d=load(c.fen());d.remove(p.square);return d.isAttacked(k,op(col))})};
const after=(c,m)=>{const d=load(c.fen());d.move(m);return d};
// themes of Step 3
const STEP3={
 dbl:c=>mv(c).filter(m=>{const d=after(c,m),k=pcs(d,'b').find(p=>p.type==='k').square;return d.isCheck()&&d.attackers(k,'w').some(s=>s!==m.to)}),
 pinhit:c=>{const t=pinned(c,'b').filter(p=>p.type!=='p');return mv(c).filter(m=>{if(m.captured)return false;const d=after(c,m);return !d.isCheck()&&safe(d,m)&&t.some(p=>d.attackers(p.square,'w').length>c.attackers(p.square,'w').length)})},
 matesac:c=>mv(c).filter(m=>!safe(after(c,m),m)&&V[m.piece]>V[m.captured||'p']),
 lure:c=>mv(c).filter(m=>!safe(after(c,m),m)&&V[m.piece]>(m.captured?V[m.captured]:0)+1),
 savefork:c=>pcs(c,'b').some(x=>hits(c,x.square,'b').length>1)?mv(c).filter(m=>!m.captured):[],
 unpin:c=>{const t=pinned(c,'w').filter(p=>p.type!=='p'&&c.attackers(p.square,'b').length);return t.length?mv(c).filter(m=>!m.captured):[]},
 skew:c=>mv(c).filter(m=>{if(!'rbq'.includes(m.piece)||m.captured)return false;const d=after(c,m);if(!safe(d,m))return false;return pcs(d,'b').some(t=>{if(!'kqr'.includes(t.type)||!d.attackers(t.square,'w').includes(m.to)||V[t.type]<V[m.piece])return false;const r=ray(m.to,t.square),i=r.indexOf(t.square),b=r.slice(i+1).find(s=>d.get(s)),q=b&&d.get(b);return q&&q.color==='b'&&!'pk'.includes(q.type)&&V[q.type]<=V[t.type]})}),
 trap:c=>mv(c).filter(m=>{if(m.captured)return false;const d=after(c,m);if(d.isCheck()||!safe(d,m))return false;const pn=pinned(d,'b').map(p=>p.square);return pcs(d,'b').some(t=>!'pk'.includes(t.type)&&!pn.includes(t.square)&&d.attackers(t.square,'w').length&&!c.attackers(t.square,'w').length&&(V[t.type]>V[d.get(d.attackers(t.square,'w')[0]).type]||!prot(d,t.square,'b'))&&mv(d).filter(x=>x.from===t.square).every(x=>{const e=after(d,x);return e.attackers(x.to,'w').some(s=>V[e.get(s).type]<V[t.type]||!prot(e,x.to,'b'))}))}),
 pinbad:c=>mv(c).filter(m=>m.captured&&c.attackers(m.to,'b').length&&safe(after(c,m),m)),
 threat:c=>mv(c).filter(m=>{if(m.captured)return false;const d=after(c,m);return !d.isCheck()&&safe(d,m)&&mate1(flip(d)).length&&hits(d,m.to,'w').length<2})};
// what kind of combination is this line? (san moves with the positions in between)
function kind(f,line){const g=[load(f)],m=[];for(const u of line.slice(0,5)){const d=load(g[g.length-1].fen());let x;try{x=d.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}catch{break}m.push(x);g.push(d)}if(m.length<3)return'';
  const[a,b,c]=m,out=[],bk=x=>pcs(x,'b').find(p=>p.type==='k').square,taken=b.to===a.to&&b.captured,hit=c.captured?[]:hits(g[3],c.to,'w');
  const mate=m[m.length-1].san.endsWith('#');
  if(a.captured&&a.captured!=='p'&&!taken)return'';if(taken&&V[a.captured||'p']>V[a.piece])return'';
  if(taken&&V[a.piece]>=(a.captured?V[a.captured]:0)&&b.piece==='k'&&(mate||hit.length>1))out.push('magnet');
  if(taken&&hit.length>1&&hit.some(h=>h.square===a.to))out.push('lurefork');
  if(taken&&!hit.some(h=>h.square===a.to)&&hit.length>1)out.push('guardfork');
  if(taken&&b.piece!=='k'&&mate)out.push('lure/block-mate');
  if(!a.captured&&!taken&&g[1].isCheck()&&hit.length>1)out.push('chasefork');
  if(!a.captured&&!g[1].isCheck()&&hit.length>1)out.push('aimfork');
  const w=pinned(g[3],'b').map(p=>p.square);if(!c.captured&&w.some(q=>g[3].attackers(q,'w').includes(c.to)))out.push('pinprep');
  if(!mate&&(c.to===a.from||(lineTo(c.from,c.to)&&'rbq'.includes(c.piece)&&ray(c.from,c.to).slice(0,ray(c.from,c.to).indexOf(c.to)).includes(a.from))))out.push('clear');
  if(!a.captured)for(const p of pcs(g[0],'b'))if('rbq'.includes(p.type))for(const q of [...pcs(g[0],'b').filter(x=>x.type!=='p').map(x=>x.square),bk(g[0])[0]+'8'])if(q!==p.square&&lineTo(p.square,q)&&g[0].attackers(q,'b').includes(p.square)&&!g[1].attackers(q,'b').includes(p.square)&&ray(p.square,q).slice(0,ray(p.square,q).indexOf(q)).includes(a.to))out.push('interfere '+q);
  return[...new Set(out)].join(',')}
function motif(c){if(MIX){const v=x=>pcs(c,x).reduce((n,p)=>n+(p.type==='k'?0:V[p.type]),0);if(Math.abs(v('w')-v('b'))>4)return[];return mv(c).filter(m=>{const d=after(c,m);return m.captured?!safe(d,m)||m.captured==='p':d.isCheck()||!safe(d,m)||!'pk'.includes(m.piece)}).map(uci)}if(STEP3[theme])return[...new Set(STEP3[theme](c).map(uci))];const out=[];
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
(async()=>{const seen=new Set();let n=0,k=0;while(Date.now()<end&&k<(MIX?400:40)){const f=position();if(!f)continue;n++;const c=load(f);if(c.isCheck()||c.isAttacked(pcs(c,'b').find(p=>p.type==='k').square,'w'))continue;
  if(MIX&&pcs(c,'b').some(t=>{if('pk'.includes(t.type))return false;const w=c.attackers(t.square,'w');return w.length&&(!prot(c,t.square,'b')||w.some(x=>V[c.get(x).type]<V[t.type]))}))continue; // something simply hangs
  let ms=motif(c);if(ms&&!ms.length)continue;if(ms===null){if(theme==='defmate'){const t=mate1(flip(c));if(!t.length||mate1(c).length)continue}else{ // some check that leaves few replies
      if(mate1(c).length)continue;if(!mv(c).some(m=>/\+/.test(m.san)))continue}}
  else if(mate1(c).length||(!['savefork','unpin'].includes(theme)&&mate1(flip(c)).length))continue;
  if(MIX){const[x,y]=await E.search(f,{depth:4,lines:2});if(!y||x.score<130||x.score-y.score<90||x.score>=9998)continue}
  const quick=await E.search(f,{depth:7,lines:2});if(!quick[1])continue;const ok=r=>{const[a,b]=r;if(theme.startsWith('mate'))return a.score===9998&&b.score<9000&&b.score!==9998;
    if(MIX)return a.score>200&&b.score<(a.score>9000?900:60)&&a.score<9998;if(theme==='matesac')return ms.includes(a.uci)&&a.score===9998&&b.score<9000;if(theme==='savefork'||theme==='unpin')return ms.includes(a.uci)&&a.score>-100&&a.score<500&&a.score-b.score>200;if(theme==='dbl'||theme==='lure')return ms.includes(a.uci)&&a.score>230&&a.score-b.score>170;
    if(theme==='defmate')return a.score>-120&&a.score<900&&b.score<-400;return ms.includes(a.uci)&&a.score>230&&a.score<1200&&a.score-b.score>170};
  if(!ok(quick))continue;const r=await E.search(f,{depth:13,lines:2});if(!r[1]||!ok(r))continue;
  const g=load(f),san=[];for(const u of r[0].line.slice(0,MIX?7:5)){try{san.push(g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san)}catch{break}}
  let tag='';if(MIX){tag=kind(f,r[0].line);if(!tag||(WANT[theme]&&!WANT[theme].test(tag)))continue}
  k++;console.log([...(tag?[tag]:[]),f.replace(' w - - 0 1',''),r[0].score,r[1].score,san.join(' ')].join(' | '))}
 console.error(theme,n,'tried',k,'found');E.quit()})();
