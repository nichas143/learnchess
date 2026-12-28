// Progress: kept in this browser at once, and synced to the viewer's private database rows when available.
// Every record has t (time of last change); the newest record wins when two devices differ.
const Store={
  s:{cards:{},seen:{},mine:{},log:{},studied:{}},who:'',remote:null,state:'local',col:null,q:{},onsync:()=>{},
  day(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},
  plus(n){const d=new Date();d.setDate(d.getDate()+n);return this.day(d)},
  load(){try{Object.assign(this.s,JSON.parse(localStorage.getItem('chess-steps'+this.who)||'{}'))}catch{}this.sync()},
  local(){try{localStorage.setItem('chess-steps'+this.who,JSON.stringify(this.s))}catch{}},
  pref(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem('chess-pref-'+k+this.who));localStorage.setItem('chess-pref-'+k+this.who,JSON.stringify(v))}catch{return null}},
  // which document a card lives in
  docOf(id){return this.s.mine[id]?'M-'+id:'L-'+id.split('-')[0]},
  build(doc){const k=doc.slice(2);
    if(doc[0]==='L')return{cards:Object.fromEntries(Object.entries(this.s.cards).filter(([i])=>!this.s.mine[i]&&i.split('-')[0]===k)),seen:this.s.seen[k]||null};
    if(doc[0]==='M')return{ex:JSON.stringify(this.s.mine[k]),card:this.s.cards[k]||null};
    if(doc[0]==='S')return{items:this.s.studied};
    return{days:Object.fromEntries(Object.entries(this.s.log).filter(([d])=>d.startsWith(k)))}},
  merge(doc,v){const k=doc.slice(2),s=this.s;let newer=false;const lww=(o,i,r)=>{const l=o[i];if(r&&(!l||r.t>l.t))o[i]=structuredClone(r);else if(l&&(!r||l.t>r.t))newer=true};
    if(doc[0]==='L'){const c=v.cards||{};for(const i in c)lww(s.cards,i,c[i]);for(const i in this.build(doc).cards)if(!c[i])newer=true;lww(s.seen,k,v.seen)}
    else if(doc[0]==='M'){const ex=JSON.parse(v.ex||'null');if(ex)lww(s.mine,k,ex);lww(s.cards,k,v.card)}
    else if(doc[0]==='D'){const d=v.days||{};for(const i in d){if(!s.log[i]||d[i].n>s.log[i].n)s.log[i]={...d[i]};else if(d[i].n<s.log[i].n)newer=true}for(const i in this.build(doc).days)if(!d[i])newer=true}
    else if(doc[0]==='S'){const it=v.items||{};for(const i in it)lww(s.studied,i,it[i]);for(const i in s.studied)if(!it[i])newer=true;this.trim()}
    return newer},
  async sync(){try{
      let id,db;if(this.remote)({id,db}=this.remote);
      else{if(!window.claude||!claude.use)return;let u;[u,db]=await Promise.all([claude.use('user'),claude.use('db')]);if(!u||!db)return;id=await u.id()}
      if(!id)return;this.col=db.collection('data/users/'+id);
      const snap=await this.col.get(),have=new Set();
      for(const d of snap.docs){have.add(d.id);if(this.merge(d.id,d.data()))this.push(d.id)}
      for(const doc of this.docs())if(!have.has(doc))this.push(doc);
      this.state='account';this.local();this.onsync();
    }catch(e){console.warn('sync',e);this.col=null;this.state='local';this.onsync()}},
  docs(){const s=this.s,o=new Set();for(const i in s.cards)o.add(this.docOf(i));for(const i in s.seen)o.add('L-'+i);for(const i in s.mine)o.add('M-'+i);for(const d in s.log)o.add('D-'+d.slice(0,7));if(Object.keys(s.studied).length)o.add('S-book');return o},
  save(doc){this.local();if(this.col)this.push(doc)},
  push(doc){const q=this.q[doc]=this.q[doc]||{};if(q.busy){q.again=1;return}q.busy=1;
    setTimeout(async()=>{q.again=0;try{await this.col.doc(doc).set(structuredClone(this.build(doc)));if(this.state!=='account'){this.state='account';this.onsync()}}catch(e){console.warn('save',e);this.state='error';this.onsync()}q.busy=0;if(q.again)this.push(doc)},600)},

  // Spaced repetition, after SM-2. grade: 0 wrong, 1 right but unsure, 2 right, 3 right, sure and quick
  grade(id,g){const c=this.s.cards[id]=this.s.cards[id]||{ease:2.5,ivl:0,n:0,lapses:0,tot:0,ok:0};
    c.t=Date.now();c.tot++;c.last=this.day();
    if(!g){c.n=0;c.lapses++;c.ease=Math.max(1.3,c.ease-.2);c.ivl=1}
    else{c.ok++;c.ease=Math.min(3,Math.max(1.3,c.ease+[0,-.15,0,.1][g]));
      c.ivl=c.n===0?1:c.n===1?(g===1?2:3):Math.max(c.ivl+1,Math.round(c.ivl*c.ease*(g===1?.7:1)));c.n++}
    c.due=this.plus(c.ivl);this.save(this.docOf(id));return c},
  count(ok,sure){const d=this.day(),l=this.s.log[d]=this.s.log[d]||{n:0,ok:0,s:[0,0],u:[0,0],g:[0,0]};l.n++;if(ok)l.ok++;
    if(sure){const a=l[sure];a[0]++;if(ok)a[1]++}this.save('D-'+d.slice(0,7))},
  lesson(id,o){this.s.seen[id]={...(this.s.seen[id]||{}),...o,t:Date.now()};this.save('L-'+id)},
  addMine(ex){ex.t=Date.now();this.s.mine[ex.id]=ex;this.s.cards[ex.id]={ease:2.5,ivl:0,n:0,lapses:0,tot:0,ok:0,t:ex.t,due:this.plus(1)};this.save('M-'+ex.id)},
  // Diagrams the person opened from a book, newest 100. r is the position as it was read, f the same after corrections by hand.
  trim(){const k=Object.keys(this.s.studied);if(k.length>100)for(const i of k.sort((a,b)=>this.s.studied[b].t-this.s.studied[a].t).slice(100))delete this.s.studied[i]},
  study(r,o){let a=5381,b=52711;for(const c of r){a=(a*33^c.charCodeAt(0))>>>0;b=(b*31^c.charCodeAt(0))>>>0}const id=a.toString(36)+b.toString(36),was=this.s.studied[id],old=was&&!was.gone;
    this.s.studied[id]={r,f:old?was.f:r,...o,t:Date.now()};this.trim();this.save('S-book');return{id,isNew:!old}},
  restudy(id,o){const x=this.s.studied[id];if(!x)return;this.s.studied[id]={...x,...o,t:Date.now()};this.save('S-book')},
  dropMine(id){this.s.mine[id]={...this.s.mine[id],gone:1,t:Date.now()};delete this.s.cards[id];this.save('M-'+id)},
};
