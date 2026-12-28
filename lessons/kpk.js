// King and pawn against king, solved completely. wins(fen) -> true if the side with the pawn wins with best play
const N=64,f=s=>s&7,r=s=>s>>3,near=(a,b)=>Math.max(Math.abs(f(a)-f(b)),Math.abs(r(a)-r(b)))<=1;
const K=[...Array(N).keys()].map(s=>[...Array(N).keys()].filter(t=>t!==s&&near(s,t)));
const hit=(p,s)=>r(s)===r(p)+1&&Math.abs(f(s)-f(p))===1; // white pawn on p attacks s
const id=(t,w,b,p)=>((t*64+w)*64+b)*64+p,win=new Uint8Array(2*64*64*64);
const ok=(t,w,b,p)=>w!==b&&w!==p&&b!==p&&!near(w,b)&&!(t===0&&hit(p,b));
// a promoted queen wins unless Black takes it at once or it is stalemate
const queens=(w,b,q)=>{if(q===w||q===b)return false;if(near(b,q)&&!near(w,q))return false;
 const sees=s=>{const x=Math.sign(f(s)-f(q)),y=Math.sign(r(s)-r(q));if(s===q||!(f(s)===f(q)||r(s)===r(q)||Math.abs(f(s)-f(q))===Math.abs(r(s)-r(q))))return false;for(let c=q+x+8*y;c!==s;c+=x+8*y)if(c===w)return false;return true};
 const legal=K[b].some(s=>!near(s,w)&&(s===q?!near(w,q):!sees(s)));return sees(b)||legal};
for(let go=true;go;){go=false;
 for(let p=8;p<56;p++)for(let w=0;w<64;w++)for(let b=0;b<64;b++){
  if(ok(0,w,b,p)&&!win[id(0,w,b,p)]){let v=K[w].some(s=>s!==p&&s!==b&&!near(s,b)&&win[id(1,s,b,p)]);const q=p+8;
   if(!v&&q!==w&&q!==b){v=q>55?queens(w,b,q):!!win[id(1,w,b,q)]||(p<16&&q+8!==w&&q+8!==b&&!!win[id(1,w,b,q+8)])}if(v){win[id(0,w,b,p)]=1;go=true}}
  if(ok(1,w,b,p)&&!win[id(1,w,b,p)]){let n=0,v=true;for(const s of K[b]){if(near(s,w)||hit(p,s))continue;if(s===p){v=false;break}n++;if(!win[id(0,w,s,p)]){v=false;break}}if(v&&n){win[id(1,w,b,p)]=1;go=true}}}}
exports.wins=fen=>{let[b,t]=fen.split(' ');if(/p/.test(b)){b=b.split('/').reverse().join('/').replace(/[a-z]/gi,x=>x<'a'?x.toLowerCase():x.toUpperCase());t=t==='w'?'b':'w'}
 const at={};b.split('/').forEach((row,i)=>{let x=0;for(const c of row)if(+c)x+=+c;else at[c]=(7-i)*8+x++});if(at.Q!==undefined)return true;if(at.P===undefined)return false;return!!win[id(t==='w'?0:1,at.K,at.k,at.P)]};
