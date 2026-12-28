/* Reads a chess diagram from a picture. Everything happens in the browser: find the board under a point, cut 64 squares, recognise each one. */
const Reader=(()=>{
  const N=20; // each square is reduced to N x N grey values
  // grey picture {w,h,d} from RGBA pixels
  const grey=(px,w,h)=>{const d=new Uint8Array(w*h);for(let i=0,j=0;i<d.length;i++,j+=4)d[i]=(px[j]*77+px[j+1]*150+px[j+2]*29)>>8;return{w,h,d}};
  // sums over rectangles in constant time
  const sums=({w,h,d})=>{const s=new Float64Array((w+1)*(h+1));for(let y=0;y<h;y++){let r=0;for(let x=0;x<w;x++){r+=d[y*w+x];s[(y+1)*(w+1)+x+1]=s[y*(w+1)+x+1]+r}}return s};
  const shrink=(g,w)=>{if(g.w<=w)return{g,k:1};const k=g.w/w,h=Math.floor(g.h/k),S=sums(g),d=new Uint8Array(w*h),W=g.w+1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=Math.floor(x*k),b=Math.max(a+1,Math.floor((x+1)*k)),t=Math.floor(y*k),u=Math.max(t+1,Math.floor((y+1)*k));d[y*w+x]=(S[u*W+b]-S[t*W+b]-S[u*W+a]+S[t*W+a])/((b-a)*(u-t))}return{g:{w,h,d},k}};
  // how well the rims of 64 squares alternate between light and dark. q = corners [x,y] top left, top right, bottom right, bottom left
  function fit(g,S,q,share){const W=g.w+1,box=(x0,y0,x1,y1)=>{x0=Math.max(0,Math.min(g.w,Math.round(x0)));x1=Math.max(0,Math.min(g.w,Math.round(x1)));y0=Math.max(0,Math.min(g.h,Math.round(y0)));y1=Math.max(0,Math.min(g.h,Math.round(y1)));return[S[y1*W+x1]-S[y0*W+x1]-S[y1*W+x0]+S[y0*W+x0],(x1-x0)*(y1-y0)]};
    const cw=(q[1][0]-q[0][0]+q[2][0]-q[3][0])/16,ch=(q[3][1]-q[0][1]+q[2][1]-q[1][1])/16,v=[];
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){const u=(c+.5)/8,t=(r+.5)/8,x=(1-t)*((1-u)*q[0][0]+u*q[1][0])+t*((1-u)*q[3][0]+u*q[2][0]),y=(1-t)*((1-u)*q[0][1]+u*q[1][1])+t*((1-u)*q[3][1]+u*q[2][1]);
      const o=box(x-cw*.46,y-ch*.46,x+cw*.46,y+ch*.46),i=box(x-cw*.3,y-ch*.36,x+cw*.3,y+ch*.36);v.push(o[1]-i[1]>0?(o[0]-i[0])/(o[1]-i[1]):0)}
    if(share){const d=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++){const sg=(r+c)%2?-1:1;if(c<7)d.push(sg*(v[r*8+c]-v[r*8+c+1]));if(r<7)d.push(sg*(v[r*8+c]-v[r*8+c+8]))}const m=[...d].sort((a,b)=>a-b)[56];return d.filter(x=>x>m*.4).length/112}
    let s=0,n=0;for(let r=0;r<8;r++)for(let c=0;c<8;c++){const a=v[r*8+c],sg=(r+c)%2?-1:1;if(c<7){s+=Math.max(-70,Math.min(70,sg*(a-v[r*8+c+1])));n++}if(r<7){s+=Math.max(-70,Math.min(70,sg*(a-v[r*8+c+8])));n++}}return s/n}
  // the board around point (px,py), or null
  function find(big,px,py){const{g,k}=shrink(big,480),S=sums(g),x=px/k,y=py/k;let top=[];
    for(let s=48;s<=Math.max(g.w,g.h);s*=1.035){const st=Math.max(1,s/36);for(let y0=y-s*.98;y0<=y-s*.02;y0+=st){if(y0<-3||y0+s>g.h+3)continue;for(let x0=x-s*.98;x0<=x-s*.02;x0+=st){if(x0<-3||x0+s>g.w+3)continue;
      const f=fit(g,S,[[x0,y0],[x0+s,y0],[x0+s,y0+s],[x0,y0+s]]);if(f>4){const near=top.findIndex(t=>Math.abs(t.x0-x0)<s/10&&Math.abs(t.y0-y0)<s/10&&Math.abs(t.s-s)<s/10);if(near>=0){if(f>top[near].f)top[near]={f,x0,y0,s}}else top.push({f,x0,y0,s});if(top.length>12){top.sort((a,b)=>b.f-a.f);top.length=8}}}}}
    if(!top.length)return null;top.sort((a,b)=>b.f-a.f);const T=sums(big);let best=null;
    // first the whole frame, then the sides, then each corner on its own
    const kinds=[[0,1,2,3],[0,1],[1,2],[2,3],[3,0],[0],[1],[2],[3]],tune=(q,d)=>{let f=fit(big,T,q);for(;d>.4;d/=2)for(let again=1,n=0;again&&n<12;n++){again=0;for(const c of kinds)for(const[ax,s]of[[0,1],[0,-1],[1,1],[1,-1]]){const z=q.map(p=>[...p]);for(const i of c)z[i][ax]+=s*d;const e=fit(big,T,z);if(e>f+1e-6){f=e;q=z;again=1}}}return q};
    for(const t of top.slice(0,8)){if(best&&best.sh>.97)break;let q=[[t.x0,t.y0],[t.x0+t.s,t.y0],[t.x0+t.s,t.y0+t.s],[t.x0,t.y0+t.s]].map(p=>p.map(v=>v*k)),f;
      q=tune(q,t.s*k/24);
      // the pattern repeats: a board that is off by one diagonal step or by two squares looks right for most of the squares
      let sh=fit(big,T,q,1);for(let again=1,n=0;again&&n<4;n++){again=0;const w=(q[1][0]-q[0][0])/8,h=(q[3][1]-q[0][1])/8,q0=q;for(const[dx,dy]of[[1,1],[1,-1],[-1,1],[-1,-1],[2,0],[-2,0],[0,2],[0,-2]]){const z=q0.map(([a,b])=>[a+dx*w,b+dy*h]),e=fit(big,T,z,1);if(e>sh+.01){sh=e;q=z;again=1}}}
      q=tune(q,t.s*k/60);f=fit(big,T,q);sh=fit(big,T,q,1);const m=t.s*k/12,out=px<Math.min(q[0][0],q[3][0])-m||px>Math.max(q[1][0],q[2][0])+m||py<Math.min(q[0][1],q[1][1])-m||py>Math.max(q[2][1],q[3][1])+m;if(out)continue;
      if(!best||sh*100+f/4>best.sh*100+best.f/4)best={f,q,sh}}
    return best&&best.f>7&&best.sh>.85?best:null}
  // Quick search for every board on a page, for the dark page and to see if a book marks Black with a dot.
  // Looks for connected patches of ink that are large enough, and tests points inside them. Slow, so the app runs it in a worker.
  function boards(big,found=()=>{}){const{g,k}=shrink(big,480),W=Math.ceil(g.w/4),H=Math.ceil(g.h/4),m=new Uint8Array(W*H),out=[];
    for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++)if(g.d[y*g.w+x]<235)m[(y>>2)*W+(x>>2)]=1;
    const pts=[];for(let i=0;i<m.length;i++)if(m[i]===1){const q=[i];m[i]=2;let x0=W,x1=0,y0=H,y1=0;for(let j=0;j<q.length;j++){const c=q[j],x=c%W,y=c/W|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=x+a,v=y+b;if(u>=0&&v>=0&&u<W&&v<H&&m[v*W+u]===1){m[v*W+u]=2;q.push(v*W+u)}}}
      const w=(x1-x0+1)*4,h=(y1-y0+1)*4;if(w<44||h<44)continue;const r=w/h;if(r>.75&&r<1.33)pts.push([(x0+x1+1)*2,(y0+y1+1)*2]);else{const st=Math.max(44,Math.min(w,h)*.6);for(let y=y0*4+st/2;y<y1*4+4;y+=st)for(let x=x0*4+st/2;x<x1*4+4;x+=st)pts.push([x,y])}}
    const inside=(q,x,y)=>x>q[0][0]&&x<q[1][0]&&y>q[0][1]&&y<q[3][1];
    for(const[x,y]of pts.slice(0,60)){if(out.some(q=>inside(q,x*k,y*k)))continue;const f=find(big,x*k,y*k);if(f&&!out.some(q=>inside(q,(f.q[0][0]+f.q[2][0])/2,(f.q[0][1]+f.q[2][1])/2))){out.push(f.q);found(f.q)}}
    return out}
  // 64 squares, a8 first, each N*N numbers: 0 = ink, 1 = paper
  function cells(g,q){const out=[],at=(u,t)=>[(1-t)*((1-u)*q[0][0]+u*q[1][0])+t*((1-u)*q[3][0]+u*q[2][0]),(1-t)*((1-u)*q[0][1]+u*q[1][1])+t*((1-u)*q[3][1]+u*q[2][1])],px=(x,y)=>{x=Math.max(0,Math.min(g.w-1.001,x));y=Math.max(0,Math.min(g.h-1.001,y));const a=x|0,b=y|0,u=x-a,t=y-b,i=b*g.w+a,d=g.d;return(1-t)*((1-u)*d[i]+u*d[i+1])+t*((1-u)*d[i+g.w]+u*d[i+g.w+1])};
    const M=Math.max(2,Math.min(5,Math.ceil((q[1][0]-q[0][0])/8/N*1.5))),all=[];
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){const a=new Float32Array(N*N);for(let i=0;i<N;i++)for(let j=0;j<N;j++){let s=0;for(let m=0;m<M;m++)for(let n=0;n<M;n++){const[x,y]=at((c+(j+(n+.5)/M)/N)/8,(r+(i+(m+.5)/M)/N)/8);s+=px(x-.5,y-.5)}s/=M*M;a[i*N+j]=s;all.push(s)}out.push(a)}
    all.sort((a,b)=>a-b);const lo=Math.min(all[Math.floor(all.length*.004)],120),hi=all[Math.floor(all.length*.8)];
    for(const a of out)for(let i=0;i<a.length;i++)a[i]=Math.max(0,Math.min(1.1,(a[i]-lo)/Math.max(30,hi-lo)));return out}
  // small neural network: 400 grey values, 64 hidden units, 13 answers (empty and twelve pieces). Weights are in reader.json
  const unpack=j=>{const o={};for(const k of 'abcd'){const b=atob(j[k].v),a=new Float32Array(b.length);for(let i=0;i<b.length;i++)a[i]=(b.charCodeAt(i)<<24>>24)*j[k].k;o[k]=a}return{...o,H:j.hidden,C:j.classes}};
  function name(net,x){const{a,b,c,d,H,C}=net,h=new Float32Array(H).map((_,i)=>b[i]),o=new Array(C.length).fill(0).map((_,i)=>d[i]);
    for(let i=0;i<x.length;i++)for(let j=0;j<H;j++)h[j]+=x[i]*a[i*H+j];for(let j=0;j<H;j++)if(h[j]>0)for(let k=0;k<o.length;k++)o[k]+=h[j]*c[j*o.length+k];
    const m=Math.max(...o),e=o.map(v=>Math.exp(v-m)),t=e.reduce((p,q)=>p+q),k=o.indexOf(m);return{p:C[k],sure:e[k]/t}}
  // a black dot to the right of the top right corner means that Black is to move
  function dot(g,q){const s=q[1][0]-q[0][0],x0=Math.round(q[1][0]+s*.012),x1=Math.min(g.w,Math.round(q[1][0]+s*.13)),y0=Math.max(0,Math.round(q[1][1]-s*.03)),y1=Math.min(g.h,Math.round(q[1][1]+s*.14)),r=Math.max(3,Math.round(s*.035));if(x1-x0<r)return false;
    for(let y=y0;y+r<=y1;y+=2)for(let x=x0;x+r<=x1;x+=2){let n=0,ink=0;for(let i=0;i<r;i++)for(let j=0;j<r;j++){n++;if(g.d[(y+i)*g.w+x+j]<150)ink++}if(ink/n>.75){
      // it must be a blob, not the edge of a long shape: paper above, below and to the right
      const pale=(x,y)=>x>=g.w||y<0||y>=g.h||g.d[Math.round(y)*g.w+Math.round(x)]>170;if(pale(x+r/2,y-r*1.3)&&pale(x+r/2,y+r*2.3)&&pale(x+r*2.3,y+r/2))return true}}return false}
  // clean paper in the middle: empty, whatever the frame of the board looks like at the rim
  const blank=c=>{for(let i=4;i<N-4;i++)for(let j=4;j<N-4;j++)if(c[i*N+j]<.86)return false;return true};
  // everything together: {q, turn, squares:[{s:'a8',p:'k',sure}...]} or null
  function read(g,net,x,y){const b=find(g,x,y);if(!b)return null;return{q:b.q,dot:dot(g,b.q),squares:cells(g,b.q).map((c,i)=>({s:'abcdefgh'[i%8]+(8-(i>>3)),...(blank(c)?{p:'.',sure:1}:name(net,c))}))}}
  return{N,grey,find,cells,fit,sums,unpack,name,dot,read,boards};
})();
if(typeof module!=='undefined')module.exports=Reader;
else if(typeof document==='undefined')onmessage=e=>{const g=e.data;Reader.boards(g,q=>postMessage({q,dot:Reader.dot(g,q)}));postMessage({done:1})};
