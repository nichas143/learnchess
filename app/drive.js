// Opens a PDF from the person's own Google Drive. Google's window shows the files; the app gets access only to the file that is picked.
// The file goes from Google straight to this browser. The access key stays in memory and is gone after a reload.
const Drive={
  set:typeof DRIVE!=='undefined'&&DRIVE||null,ready:null,token:null,till:0,
  load(){return this.ready=this.ready||(async()=>{
    const add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('load'));document.head.append(s)});
    await Promise.all([add('https://apis.google.com/js/api.js').then(()=>new Promise((ok,no)=>gapi.load('picker',{callback:ok,onerror:()=>no(Error('load'))}))),add('https://accounts.google.com/gsi/client')]);
  })().catch(e=>{this.ready=null;throw e})},
  sign(){return new Promise((ok,no)=>{if(this.token&&Date.now()<this.till)return ok();
    google.accounts.oauth2.initTokenClient({client_id:this.set.clientId,scope:'https://www.googleapis.com/auth/drive.file',
      callback:r=>{if(r.error||!r.access_token||!google.accounts.oauth2.hasGrantedAllScopes(r,'https://www.googleapis.com/auth/drive.file'))return no(Error('access'));this.token=r.access_token;this.till=Date.now()+(r.expires_in-120)*1000;ok()},
      error_callback:e=>no(Error(e.type==='popup_failed_to_open'?'popup':'closed'))}).requestAccessToken({prompt:''})})},
  choose(){return new Promise(ok=>{const P=google.picker,v=new P.DocsView(P.ViewId.DOCS).setMimeTypes('application/pdf').setIncludeFolders(true).setSelectFolderEnabled(false).setMode(P.DocsViewMode.LIST);
    const w=new P.PickerBuilder().addView(v).setSelectableMimeTypes('application/pdf').setOAuthToken(this.token).setDeveloperKey(this.set.apiKey).setAppId(this.set.appId).setOrigin(location.origin).setTitle('Choose a PDF')
      .setCallback(d=>{const a=d[P.Response.ACTION];if(a===P.Action.PICKED){w.dispose();ok(d[P.Response.DOCUMENTS][0])}else if(a===P.Action.CANCEL){w.dispose();ok(null)}}).build();w.setVisible(true)})},
  // resolves to a File, or null if nothing was picked. say(text) reports how far it is
  async pick(say){await this.load();await this.sign();const d=await this.choose();if(!d)return null;say(`Getting “${d.name}” from Drive…`);
    const r=await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(d.id)}?alt=media&supportsAllDrives=true`,{headers:{Authorization:'Bearer '+this.token}});
    if(!r.ok){if(r.status===401)this.token=null;throw Error('get')}
    const all=+r.headers.get('content-length')||+d.sizeBytes||0,parts=[],rd=r.body.getReader();let n=0,last=0;
    for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;const p=all?Math.min(99,Math.floor(n/all*100)):0;if(p>=last+5){last=p;say(`Getting “${d.name}” from Drive… ${p}%`)}}
    return new File(parts,d.name,{type:'application/pdf'})},
};
