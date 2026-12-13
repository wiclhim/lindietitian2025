'use strict';
const {makeService,PublicError}=require('../backend/loyalty');
const {connect,identify,winners}=require('../backend/firebase');
const {digest}=require('../backend/secrets');
let ready=false;
module.exports=async function loyalty(req,res){
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST'||req.headers['content-type']?.split(';')[0]!=='application/json')
    return res.status(405).json({message:'請由官網操作'});
  const origin=req.headers.origin;
  if(origin && origin!=='https://'+req.headers.host)return res.status(403).json({message:'來源不符'});
  if(!process.env.MEMBER_MASTER || !process.env.SERVICE_REFRESH)
    return res.status(503).json({message:'會員系統準備中，請稍後再試'});
  const b=req.body;
  if(!b||typeof b.action!=='string'||JSON.stringify(b).length>4096)return res.status(400).json({message:'格式錯誤'});
  try {
    const {db,client}=await connect();
    if(!ready){
      const record=(await db.collection('_credentials').doc('manager').get()).data();
      if(record?.ready!==digest('v1-ready'))return res.status(503).json({message:'會員系統切換中，請稍後再試'});
      ready=true;
    }
    if(b.action==='winners'){
      res.setHeader('Cache-Control','public, max-age=0, s-maxage=60');
      return res.status(200).json({items:await winners(client)});
    }
    const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.socket?.remoteAddress||'local').split(',')[0].trim();
    const token=(req.headers.authorization||'').replace(/^Bearer /,'');
    const run=makeService({db,identify});
    return res.status(200).json(await run(b,token,ip));
  }catch(e){
    if(e instanceof PublicError)return res.status(e.status).json({message:e.message});
    console.error('Member operation failed',String(e.code||'internal').slice(0,32));
    return res.status(503).json({message:'服務暫時無法使用，請稍後再試'});
  }
};
