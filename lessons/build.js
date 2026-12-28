const fs=require('fs'),{Chess}=require('chess.js');
const L=require('./lessons.src.js'),M=require('./more.src.js');
const by=Object.fromEntries(L.map(l=>[l.id,l]));
// split special moves; topics follow the usual beginner order
const sp=by.special.items;
by.castle={id:'castle',title:'Castling',about:'King to safety, rook into play',keys:by.special.keys.slice(0,2).concat('An attacked rook, or an attacked square that only the rook crosses, does not stop you.'),items:[0,1,3,4,5,6].map(i=>sp[i])};
by.passant={id:'passant',title:'En passant',about:'The pawn capture people forget',keys:['It is only for pawns, and only after a double step that lands right beside your pawn.','You capture as if the pawn had moved a single step.','Do it at once or lose the chance.'],items:[2,7,8,9].map(i=>sp[i])};
const order=['board','lines','royals','knight','attack','pawn','defend','capture','check','mateq','mater','castle','value','twofold','stale','passant','notation'];
const all=order.map(i=>M[i]||by[i]);
{const b=M.board.items;b.unshift(b.splice(2,1)[0]);}
const V={p:1,n:3,b:3,r:5,q:9,k:99},op=c=>c=='w'?'b':'w',sqs=[];for(const f of 'abcdefgh')for(let r=1;r<9;r++)sqs.push(f+r);
const full=f=>{let p=f.split(' ');return [p[0],p[1]||'w',p[2]||'-',p[3]||'-','0','1'].join(' ')};
const load=f=>{const c=new Chess();c.load(full(f),{skipValidation:true});return c};
const uci=m=>m.from+m.to+(m.promotion||'');
const mv=(c,sq)=>c.moves({verbose:true,...(sq?{square:sq}:{})});
const pieces=(c,col)=>c.board().flat().filter(p=>p&&(!col||p.color==col));
let err=0;const bad=(id,...a)=>{err++;console.log('!!',id,...a)};
function gain(c){let b=0;for(const m of mv(c))if(m.captured){const d=new Chess(c.fen());d.move(m);const back=mv(d).some(x=>x.to==m.to&&x.captured);b=Math.max(b,V[m.captured]-(back?V[m.piece]:0))}return b}
function lossAt(c,sq){let b=-99;for(const m of mv(c))if(m.to==sq&&m.captured){const d=new Chess(c.fen());d.move(m);const back=mv(d).some(x=>x.to==sq&&x.captured);b=Math.max(b,V[m.captured]-(back?V[m.piece]:0))}return b}
function solve(id,q){const c=load(q.fen),g=q.goal||{},me=c.turn();
 if(q.type=='sq'){
  if(g.at)return g.at; if(g.diag){return ['c2','b3','a4','e2','f3','g4','h5']}
  if(g.moves)return [...new Set(mv(c,g.moves).filter(m=>c.get(g.moves).type!='k'||(()=>{const d=load(q.fen);const p=d.remove(g.moves);d.remove(m.to);d.put(p,m.to);return !d.isAttacked(m.to,op(me))})()).map(m=>m.to))];
  if(g.hits)return pieces(c,op(c.get(g.hits).color)).filter(p=>c.attackers(p.square,op(p.color)).includes(g.hits)).map(p=>p.square);
  if(g.loose)return pieces(c,g.loose).filter(p=>p.type!='k'&&!c.attackers(p.square,g.loose).length).map(p=>p.square);
  if(g.danger)return pieces(c,g.danger).filter(p=>p.type!='k'&&!c.attackers(p.square,g.danger).length&&c.attackers(p.square,op(g.danger)).length).map(p=>p.square);
  if(g.attackers)return c.attackers(g.attackers,me);
 }
 if(q.type=='pick'){ if(g.status){const k=c.isCheck(),n=mv(c).length;q.options=['Check','Mate','Stalemate','The game goes on'];return n?(k?0:3):(k?1:2)}
  if(g.castleok)return mv(c).some(m=>m.flags.includes(g.castleok=='K'?'k':'q'))?0:1; return q.a}
 if(q.type=='route'){ const start=pieces(c,me).find(p=>p.type!='p'||pieces(c,me).length==1).square; q.piece=start;
  const full0=(1<<g.stars.length)-1;let fr=[[c.fen(),start,0]],seen=new Set(),n=0;
  while(fr.length&&n<12){n++;const nx=[];for(const[f,s,st]of fr){const d=load(f);for(const m of mv(d,s)){const e=load(f);e.move(m);if(g.safe&&e.isAttacked(m.to,op(me)))continue;let t=st;const i=g.stars.indexOf(m.to);if(i>=0)t|=1<<i;if(t==full0)return n;
   const p=e.fen().split(' ');p[1]=me;p[3]='-';const F=p.join(' '),k=p[0]+t;if(!seen.has(k)){seen.add(k);nx.push([F,m.to,t])}}}fr=nx}
  return 0}
 if(q.type=='move'){ if(c.isAttacked(pieces(c,op(me)).find(p=>p.type=='k').square,me))bad(id,'opponent already in check');
  return mv(c).filter(m=>{const d=new Chess(c.fen());d.move(m);
   if(g.uci)return g.uci.includes(uci(m)); if(g.san)return g.san.includes(m.san);
   if(g.mate)return d.isCheckmate(); if(g.promo)return m.promotion==g.promo;
   if(g.free)return m.captured&&!d.isAttacked(m.to,op(me));
   if(g.check)return d.isCheck()&&!mv(d).some(x=>x.captured); if(g.checksafe)return d.isCheck()&&!mv(d).some(x=>x.to==m.to);
   if(g.only)return true; if(g.capcheck)return m.captured&&d.fen(); if(g.castle)return /[kq]/.test(m.flags); if(g.ep)return m.flags.includes('e');
   if(g.attack)return d.attackers(g.attack,me).includes(m.to)&&!d.isAttacked(m.to,op(me));
   if(g.save){const s=m.from==g.save?m.to:g.save;return lossAt(d,s)<=0&&gain(d)<=0}
   if(g.best)return q.bestUci?q.bestUci.includes(uci(m))&&!!m.captured:true;
  }).map(uci)}
}
const best=fs.existsSync('best.json')?JSON.parse(fs.readFileSync('best.json')):{};const need={};
const out=all.map(l=>({id:l.id,step:1,title:l.title,about:l.about,keys:l.keys,items:l.items.filter(q=>!q.drop).map((q,i)=>{q={...q};const id=l.id+'-'+(i+1);
 if(q.type=='read'){load(q.fen);return{...q,id,fen:full(q.fen)}}
 if(q.goal&&(q.goal.best||q.goal.free)){const k=full(q.fen);need[id]=k;if(best[k])q.bestUci=best[k]}
 const a=solve(id,q);if(a==null||(Array.isArray(a)&&!a.length)||(q.type=='route'&&!a))bad(id,'no answer');
 const c=load(q.fen);let show=a;if(q.type=='move'){show=a.map(u=>mv(c).find(m=>uci(m)==u).san)}
 console.log(id.padEnd(12),q.type.padEnd(5),JSON.stringify(q.goal||{}).padEnd(30),q.type=='pick'?q.options[a]:JSON.stringify(show));
 q.fen=full(q.fen);q.a=a;q.id=id;if(q.goal&&q.goal.stars){q.stars=q.goal.stars;if(q.goal.safe)q.safe=1}
 const g=q.goal||{};q.kind=Object.keys(g)[0]||'';if(q.kind=='attack'||q.kind=='save')q.target=g[q.kind];delete q.goal;delete q.bestUci;return q})}));
// made by steps.js
for(const l of [2,3,4,5].filter(n=>fs.existsSync(`step${n}.json`)).flatMap(n=>JSON.parse(fs.readFileSync(`step${n}.json`)))){if(out.some(x=>x.id===l.id))bad(l.id,'lesson id used twice');out.push(l)}
fs.writeFileSync('need.json',JSON.stringify(need));
fs.writeFileSync('../app/lessons.json','{"version":1,"lessons":[\n'+out.map(l=>JSON.stringify({...l,items:undefined}).slice(0,-1)+',"items":[\n'+l.items.map(i=>JSON.stringify(i)).join(',\n')+'\n]}').join(',\n')+'\n]}\n');
console.log(out.length,'lessons',out.flatMap(l=>l.items).filter(i=>i.type!='read').length,'exercises',err,'errors');
