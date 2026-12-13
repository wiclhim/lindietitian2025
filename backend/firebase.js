'use strict';
const {initializeServerApp,deleteApp}=require('firebase/app');
const {getAuth}=require('firebase/auth');
const {getFirestore,collection,doc,getDoc,setDoc,deleteDoc,runTransaction,
  getDocs,query,where,limit,setLogLevel}=require('firebase/firestore/lite');
const {initializeApp}=require('firebase-admin/app');
const {getAuth:serverAuth}=require('firebase-admin/auth');
const projectId='lindietitian-85b48';
const verifier=serverAuth(initializeApp({projectId}));
setLogLevel('silent');

async function identify(token){
  const claims=await verifier.verifyIdToken(token);
  if (claims.firebase?.sign_in_provider!=='anonymous'||claims.uid===process.env.SERVICE_UID) throw Error('Unexpected identity');
  return claims.uid;
}

// A single server-only Firebase identity is scoped by the deployed rules.
// Never use a visitor's token to open the server connection.
let state, pending;
async function connect() {
  if (state && state.until>Date.now())return state;
  if (!pending) pending=open().finally(()=>{pending=null;});
  return pending;
}
async function open() {
  const apiKey=process.env.MEMBER_WEB_KEY;
  const resp=await fetch('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(apiKey),{
    method:'POST',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:process.env.SERVICE_REFRESH}),
    signal:AbortSignal.timeout(10000)
  });
  if(!resp.ok)throw Error('Service unavailable');
  const t=await resp.json();
  if(!t.user_id || t.user_id!==process.env.SERVICE_UID)throw Error('Service identity mismatch');
  const app=initializeServerApp({apiKey,appId:'mumu-service',projectId},{authIdToken:t.id_token});
  const auth=getAuth(app);
  await auth.authStateReady();
  if(auth.currentUser?.uid!==t.user_id)throw Error('Server validation failed');
  const old=state;
  const client=getFirestore(app);
  state={app,client,db:adapter(client),until:Date.now()+Math.min(3000,Number(t.expires_in)-120)*1000};
  if(old)setTimeout(()=>deleteApp(old.app).catch(()=>{}),90000).unref();
  return state;
}
function adapter(client){
  const snap=d=>({exists:d.exists(),data:()=>d.data()});
  function wrap(r) {
    return {raw:r,id:r.id,get:async()=>snap(await getDoc(r)),delete:()=>deleteDoc(r),
      create:async data=>runTransaction(client,async tx=>{
        if((await tx.get(r)).exists())throw Error('Record already exists');
        tx.set(r,data);
      })};
  }
  return {
    collection:name=>({doc:id=>wrap(id?doc(client,name,id):doc(collection(client,name)))}),
    runTransaction:fn=>runTransaction(client,async tx=>fn({
      get:async r=>snap(await tx.get(r.raw)),
      set:(r,v)=>tx.set(r.raw,v),
      // Callers have already read the document or allocated a random ID.
      create:(r,v)=>tx.set(r.raw,v),
      update:(r,v)=>tx.update(r.raw,v),
      delete:r=>tx.delete(r.raw)
    }))
  };
}
async function winners(client){
  const s=await getDocs(query(collection(client,'prizes'),where('claimed','==',true),limit(250)));
  return s.docs.map(d=>({...d.data(),id:d.id})).filter(p=>!['loyalty_reward','game_reward'].includes(p.type)&&p.winner)
    .sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)).slice(0,40)
    .map(p=>({id:p.id,name:p.name,winner:{name:Array.from(String(p.winner.name||'貴'))[0]+'○',
      phone:'*******'+String(p.winner.phone||'').slice(-3)}}));
}
module.exports={connect,identify,adapter,winners};
