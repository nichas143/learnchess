const {Chess}=require('chess.js');const op=c=>c==='w'?'b':'w';const load=f=>{const c=new Chess();c.load(f,{skipValidation:true});return c};const moves=(c,sq)=>c.moves({verbose:true,...(sq?{square:sq}:{})});
function route(q){const me=q.fen.split(' ')[1],full=(1<<q.stars.length)-1;let fr=[[q.fen,q.piece,0,[]]];const seen=new Set();for(let n=0;n<q.a;n++){const nx=[];for(const[f,s,st,pa]of fr)for(const m of moves(load(f),s)){const e=load(f);e.move(m);if(q.safe&&e.isAttacked(m.to,op(me)))continue;const i=q.stars.indexOf(m.to),t=i<0?st:st|1<<i,p=e.fen().split(' ');p[1]=me;p[3]='-';const P=[...pa,m.from+m.to];if(t===full)return P;const k=p[0]+t;if(!seen.has(k)){seen.add(k);nx.push([p.join(' '),m.to,t,P])}}fr=nx}return[]}


module.exports={route};