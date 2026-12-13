import { auth, db } from './firebase';
import { signInAnonymously, signOut } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';

let deadline;
export async function call(action, fields={}) {
  const headers = {'Content-Type':'application/json'};
  if(auth.currentUser) headers.Authorization='Bearer '+await auth.currentUser.getIdToken();
  const response=await fetch('/api/loyalty',{method:'POST',cache:'no-store',
    credentials:'omit',headers,body:JSON.stringify({...fields,action})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.message || '服務暫時無法使用，請稍後再試');
  return data;
}
export async function login(action,fields) {
  if(!auth.currentUser) await signInAnonymously(auth);
  const {until}=await call(action,fields);
  clearTimeout(deadline);
  deadline=setTimeout(()=>{window.location.replace('/');},Math.max(1,until-Date.now()));
  if(action==='manager') return;
  const record=await getDocFromServer(doc(db,'customers',fields.phone));
  if(!record.exists())throw new Error('目前無法取得會員資料，請重新登入');
  return {...record.data(),id:record.id};
}
export async function logout() {
  clearTimeout(deadline);
  try { if(auth?.currentUser) await call('logout'); }
  finally {
    if(auth) await signOut(auth).catch(()=>{});
    // Clear the in-memory Firestore cache when another customer uses the same device.
    window.location.replace('/');
  }
}
