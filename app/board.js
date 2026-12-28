// The board: draws a position, and reports moves and taps.
const FILES='abcdefgh';
const pieceSvg=(k,c='')=>`<svg viewBox="0 0 40 40" class="p${k[0]} ${c}" aria-hidden="true"><use href="#${k}"/></svg>`;
const NAMES={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
class Board{
  constructor(el,arrows,wrap){
    this.el=el;this.svg=arrows;this.wrap=wrap;this.o={fen:'8/8/8/8/8/8/8/8 w - - 0 1'};this.sel=null;this.focus='e4';
    el.addEventListener('pointerdown',e=>this.down(e));
    el.addEventListener('click',e=>{const s=e.target.closest('.sq');if(s&&e.detail===0)this.tap(s.dataset.s)}); // keyboard
    el.addEventListener('keydown',e=>{const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(!d)return;e.preventDefault();
      const f=this.o.flip?-1:1,x=FILES.indexOf(this.focus[0])+d[0]*f,y=+this.focus[1]+d[1]*f;if(x<0||x>7||y<1||y>8)return;this.focus=FILES[x]+y;this.paint();this.at(this.focus).focus()});
  }
  set(o){const keep=o.fen===this.o.fen;this.o=o;if(!keep)this.sel=null;this.paint()}
  up(o){this.set({...this.o,...o})}
  at(s){return this.el.querySelector(`[data-s=${s}]`)}
  parse(){const m={};this.o.fen.split(' ')[0].split('/').forEach((r,i)=>{let x=0;for(const c of r){if(+c)x+=+c;else{m[FILES[x]+(8-i)]=(c<'a'?'w':'b')+c.toLowerCase();x++}}});return m}
  paint(){
    const o=this.o,p=this.pos=this.parse(),has=(k,s)=>o[k]&&o[k].includes(s);let h='';
    const dots=this.sel&&o.dots?o.dots(this.sel):[];
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const x=o.flip?7-c:c,y=o.flip?r+1:8-r,s=FILES[x]+y,k=p[s],cl=['sq'];
      if((x+y)%2)cl.push('dk');
      if(has('last',s))cl.push('last');if(has('marks',s))cl.push('mk');if(has('risk',s))cl.push('risk');if(o.check===s)cl.push('chk');
      if(has('taps',s))cl.push('tap');if(has('good',s))cl.push('good');if(has('miss',s))cl.push('miss');if(has('wrong',s))cl.push('wrong');
      if(this.sel===s)cl.push('sel');if(dots.includes(s))cl.push('dot',k?'has':'');
      if(k&&this.mine(k))cl.push('can');
      const lab=o.nolabel?'':(r===7?`<small class="f">${FILES[x]}</small>`:'')+(c===0?`<small class="r">${y}</small>`:'');
      const star=has('stars',s)?'<svg class="star" viewBox="0 0 24 24"><path fill="#0a8c86" stroke="#fff" d="M12 1.5l3.2 6.9 7.5.9-5.600 5.100 1.500 7.400L12 18.100 5.400 21.800l1.500-7.400L1.300 9.300l7.500-.9z"/></svg>':'';
      h+=`<button type="button" class="${cl.join(' ')}" data-s="${s}" tabindex="${s===this.focus?0:-1}" aria-label="${o.nolabel?'square':s}${k?`, ${k[0]==='w'?'white':'black'} ${NAMES[k[1]]}`:''}">${lab}${star}${k&&!o.hide?pieceSvg(k):''}</button>`;
    }
    this.el.innerHTML=h;this.drawArrows();
  }
  mine(k){const m=this.o.movable;return m&&(m==='any'||m===k[0])}
  drawArrows(){
    const xy=s=>{let x=FILES.indexOf(s[0]),y=8-s[1];if(this.o.flip){x=7-x;y=7-y}return[x+.5,y+.5]};
    const one=(a,col)=>{const[x1,y1]=xy(a.slice(0,2)),[x2,y2]=xy(a.slice(2,4)),l=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/l,uy=(y2-y1)/l,ex=x2-ux*.12,ey=y2-uy*.12,bx=ex-ux*.34,by=ey-uy*.34,sx=x1+ux*.36,sy=y1+uy*.36;
      return`<path d="M${sx} ${sy}L${bx} ${by}" style="stroke:${col}" stroke-width=".13" stroke-linecap="round"/><path d="M${ex} ${ey}L${bx-uy*.19} ${by+ux*.19}L${bx+uy*.19} ${by-ux*.19}z" style="fill:${col}"/>`};
    this.svg.innerHTML=(this.o.arrows||[]).map(a=>one(a,'var(--arr)')).join('')+(this.o.arrows2||[]).map(a=>one(a,'var(--arrbad)')).join('');
  }
  tap(s){
    this.focus=s;const o=this.o;
    if(o.onTap){o.onTap(s);return}
    if(!o.onMove)return;
    if(this.sel&&this.sel!==s&&!(this.pos[s]&&this.mine(this.pos[s])&&!o.free&&!this.castles(this.sel,s))){const f=this.sel;this.sel=null;this.go(f,s);return}
    this.sel=this.sel===s?null:(this.pos[s]&&this.mine(this.pos[s])?s:null);this.paint();
  }
  castles(f,t){return this.pos[f]&&this.pos[f][1]==='k'&&this.pos[t]&&this.pos[t][1]==='r'&&this.o.legal&&!!this.o.legal(f,this.king(f,t))}
  king(f,t){return(t[0]>f[0]?'g':'c')+f[1]}
  async go(f,t){
    if(this.pos[t]&&this.castles(f,t))t=this.king(f,t);
    let pr;const k=this.pos[f];
    if(!this.o.free&&k&&k[1]==='p'&&(t[1]==='8'||t[1]==='1')&&(!this.o.legal||this.o.legal(f,t))){pr=await this.ask(k[0]);if(!pr){this.paint();return}}
    this.paint();if(this.o.onMove)this.o.onMove(f,t,pr);
  }
  ask(c){return new Promise(r=>{const d=document.createElement('div');d.id='promo';d.innerHTML='<div>'+[...'qrbn'].map(p=>`<button type="button" data-p="${p}" aria-label="${NAMES[p]}">${pieceSvg(c+p)}</button>`).join('')+'</div>';
    d.onclick=e=>{const b=e.target.closest('button');d.remove();r(b?b.dataset.p:null)};this.wrap.append(d);d.querySelector('button').focus()})}
  down(e){
    const b=e.target.closest('.sq');if(!b||e.button)return;const s=b.dataset.s,k=this.pos[s],o=this.o;
    if(o.onTap||!o.onMove||!k||!this.mine(k)||(this.sel&&this.sel!==s&&(o.free||this.castles(this.sel,s)))){
      const up=ev=>{removeEventListener('pointerup',up);removeEventListener('pointercancel',no);const q=this.under(ev);if(q===s)this.tap(s)},no=()=>{removeEventListener('pointerup',up);removeEventListener('pointercancel',no)};
      addEventListener('pointerup',up);addEventListener('pointercancel',no);return}
    e.preventDefault();const was=this.sel===s;this.sel=s;this.focus=s;this.paint();
    const w=b.getBoundingClientRect().width||this.at(s).getBoundingClientRect().width,x0=e.clientX,y0=e.clientY;let g=null;
    const mv=ev=>{if(!g&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<5)return;if(!g){g=document.createElement('div');g.id='ghost';g.style.width=g.style.height=w+'px';g.innerHTML=pieceSvg(k);document.body.append(g);const v=this.at(s).querySelector('svg:not(.star)');if(v)v.style.opacity=.25}
      g.style.left=ev.clientX-w/2+'px';g.style.top=ev.clientY-w/2+'px'};
    const end=ev=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);if(g)g.remove();
      const t=ev.type==='pointerup'?this.under(ev):null;
      if(g){this.sel=null;if(t&&t!==s)this.go(s,t);else{if(o.free&&!t&&o.onOff)o.onOff(s);this.paint()}}
      else{if(was)this.sel=null;this.paint()}};
    addEventListener('pointermove',mv);addEventListener('pointerup',end);addEventListener('pointercancel',end);
  }
  under(ev){const q=document.elementFromPoint(ev.clientX,ev.clientY),b=q&&q.closest('#board .sq');return b?b.dataset.s:null}
  slide(f,t){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const a=this.at(f),b=this.at(t),v=b&&b.querySelector('svg:not(.star)');if(!v||!a)return;const r=a.getBoundingClientRect(),q=b.getBoundingClientRect();b.style.zIndex=4;v.animate([{transform:`translate(${r.left-q.left}px,${r.top-q.top}px)`},{transform:'none'}],{duration:220,easing:'ease-out'}).onfinish=()=>b.style.zIndex=''}
}
