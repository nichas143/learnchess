// Starts the app. If config.js has login settings, it starts only after the person has signed in.
(()=>{
const add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error(src));document.body.append(s)});
const start=()=>add('app.js');
if(!LOGIN||window.claude)return start();
document.body.classList.add('out');
const el=document.createElement('section');el.id='login';document.querySelector('header').after(el);
let auth,running=null;
const SAY={'auth/invalid-email':'That email address is not complete.','auth/user-disabled':'This login has been switched off.','auth/too-many-requests':'Too many tries. Wait a few minutes, then try again.','auth/network-request-failed':'There is no connection. Check your internet, then try again.'};
const WRONG='The email or the password is not right.';
function form(){el.innerHTML=`<form novalidate><h2>Log in to practise</h2><p>You need a login from the owner of this app.</p>
  <label for="em">Email</label><input id="em" type="email" autocomplete="username" autocapitalize="none" spellcheck="false">
  <label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password">
  <p class="say" role="status" hidden></p><button class="btn go">Log in</button><button type="button" class="btn" id="forgot">Set a new password</button></form>`;
  const f=el.firstChild,em=f.querySelector('#em'),pw=f.querySelector('#pw'),out=f.querySelector('.say'),all=[...f.querySelectorAll('button')];
  const say=t=>{out.hidden=!t;out.textContent=t};
  const run=async job=>{say('');all.forEach(b=>b.disabled=true);try{await job()}catch(e){say(SAY[e.code]||(/password|credential|user-not-found/.test(e.code)?WRONG:'That did not work. Try again in a moment.'))}all.forEach(b=>b.disabled=false)};
  f.onsubmit=e=>{e.preventDefault();if(!em.value.trim()||!pw.value)return say('Fill in your email and your password.');
    run(async()=>{await auth.signInWithEmailAndPassword(em.value.trim(),pw.value)})};
  f.querySelector('#forgot').onclick=()=>{if(!em.value.trim()){say('Fill in your email first.');return em.focus()}
    run(async()=>{try{await auth.sendPasswordResetEmail(em.value.trim())}catch(e){if(e.code!=='auth/user-not-found')throw e}say('If this email has a login, a message with a link is on its way. Look in your spam folder too.')})};
  em.focus()}
function enter(u){running=u.uid;Store.who=':'+u.uid;Store.remote={id:u.uid,db:firebase.firestore()};
  const b=document.createElement('button');b.id='logout';b.type='button';b.textContent='Log out';b.title=u.email||'';b.onclick=()=>auth.signOut();document.querySelector('h1').after(b);
  el.remove();document.body.classList.remove('out');start()}
el.innerHTML='<p>One moment…</p>';
(async()=>{try{
  await add('vendor/firebase-app-compat.js');await add('vendor/firebase-auth-compat.js');await add('vendor/firebase-firestore-compat.js');
  firebase.initializeApp(LOGIN);auth=firebase.auth();
  if(LOGIN.local){auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true});firebase.firestore().useEmulator('127.0.0.1',8080)}
  auth.onAuthStateChanged(u=>{if(running){if(!u||u.uid!==running)location.reload()}else if(u)enter(u);else form()});
}catch(e){console.error(e);el.innerHTML='<p>The login did not load. Check your internet, then reload the page.</p>'}})();
})();
