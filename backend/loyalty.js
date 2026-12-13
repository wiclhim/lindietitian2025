'use strict';
const { randomInt, randomUUID } = require('node:crypto');
const { digest, matches, verifier, protect, reveal } = require('./secrets');
class PublicError extends Error {
  constructor(status,message){ super(message); this.status=status; }
}
function ensure(ok,message='操作資料有誤',status=400) {
  if (!ok) throw new PublicError(status,message);
}
const denied='登入已失效，請重新登入';
const failed='帳號或密碼錯誤，請重新確認';
const day=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const millis=t=>t?.toMillis?.() ?? (t?.seconds ? t.seconds*1000 : new Date(t).getTime());
const goodDate=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const validPhone=s=>typeof s==='string' && /^\d{1,20}$/.test(s);
const validPin=s=>typeof s==='string' && /^\d{4,6}$/.test(s);
const isId=s=>typeof s==='string' && /^[a-zA-Z0-9_-]{1,128}$/.test(s);
const count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
function makeService({db, identify}) {
  const doc=(g,id)=>db.collection(g).doc(id);
  const customer=n=>doc('customers',n);
  const cred=n=>doc('_credentials',n);
  const staffRef=doc('_credentials','manager');
  // Reserve the attempt before doing expensive verification, across all instances.
  async function throttle(key,max,window=900000) {
    const ref=doc('_limits',digest(key));
    return db.runTransaction(async tx=>{
      const old=(await tx.get(ref)).data(),now=Date.now();
      const times=(old?.times || []).filter(t=>t>now-window);
      ensure(times.length<max,'嘗試次數過多，請稍後再試',429);
      times.push(now);
      tx.set(ref,{times});
      return ref;
    });
  }
  async function checkPassword(ref,pin) {
    ensure(typeof pin==='string' && pin.length>0 && pin.length<=128, failed,401);
    const slot=await throttle('login:'+ref.id,5);
    const current=await ref.get();
    ensure(await matches(current.data(),pin),failed,401);
    await slot.delete();
    return current.data();
  }
  async function newSession(sid,record,role,phone=null) {
    const until=Date.now()+(role==='manager'?8:2)*3600000;
    await doc('_sessions',sid).create({uid:record.uid,role,phone,until:new Date(until)});
    return {until};
  }
  async function requireSession(sid) {
    const session=doc('_sessions',sid);
    const s=(await session.get()).data();
    ensure(s && millis(s.until)>Date.now(),denied,401);
    const proof=await (s.role==='manager'?staffRef:cred(s.phone)).get();
    ensure(proof.data()?.uid===s.uid,denied,401);
    return {...s,session,memberId:proof.data().memberId||s.uid};
  }
  async function register({phone,pin,name},visit) {
    ensure(validPhone(phone)&&/^09\d{8}$/.test(phone),'請輸入 09 開頭的 10 碼手機號碼');
    ensure(validPin(pin),'請設定 4～6 碼數字查詢密碼');
    ensure(typeof name==='string' && name.trim() && name.trim().length<=40,'請輸入稱呼，最多 40 個字');
    const record=await protect(phone,pin);
    const data={name:name.trim(),phone,points:visit?.bentoQty||0,totalSpent:visit?.amount||0,
      history:visit?[visit]:[],usedTicketCount:0,redeemedMilestones:[],joinedAt:new Date()};
    if(visit) data.lastVisit=new Date(visit.date);
    await db.runTransaction(async tx=>{
      const existing=await tx.get(customer(phone)), old=await tx.get(cred(phone));
      ensure(!existing.exists && !old.exists,'無法建立帳號，請確認輸入或改用登入查詢',409);
      tx.create(cred(phone),record);
      tx.create(customer(phone),data);
    });
    return record;
  }
  async function staff(s,b,ip) {
    const {action,phone,pin}=b;
    if(action==='reauth'||action==='reveal'||action==='changePassword') {
      await throttle('manager-check:'+ip,25);
      const current=await checkPassword(staffRef,pin);
      ensure(current.uid===s.uid,denied,401);
      if(action==='reauth')return {ok:true};
      if(action==='changePassword') {
        ensure(typeof b.next==='string' && b.next.length>=6 && b.next.length<=100 && b.next!==pin,
          '請設定 6～100 個字元的新密碼，且須與原密碼不同');
        const next={...await verifier(b.next),uid:randomUUID(),ready:current.ready};
        await db.runTransaction(async tx=>{
          ensure((await tx.get(staffRef)).data()?.uid===s.uid,denied,401);
          tx.set(staffRef,next);
          tx.create(db.collection('_audit').doc(),{action,at:new Date(),staff:s.uid});
        });
        return {ok:true};
      }
      ensure(validPhone(phone));
      await throttle('pin-access:'+s.uid,10);
      const record=(await cred(phone).get()).data();
      ensure(record?.box,'此會員沒有可顯示的查詢密碼',404);
      await db.collection('_audit').doc().create({action,member:record.memberId||record.uid,staff:s.uid,at:new Date()});
      return {pin:reveal(phone,record)};
    }
    if(action==='addCustomer') {
      ensure(goodDate(b.date)&&count(b.amount,10000000)&&count(b.bentoQty,10000)&&(b.amount+b.bentoQty>0));
      await register({phone,pin,name:'店內新客'},{date:new Date(b.date).toISOString(),amount:b.amount,bentoQty:b.bentoQty});
      return {ok:true};
    }
    if(action==='removeCustomer') {
      ensure(validPhone(phone));
      await db.runTransaction(async tx=>{
        const record=(await tx.get(cred(phone))).data();
        ensure(record && (await tx.get(customer(phone))).exists,'找不到會員',404);
        // Reserve the old number so a new registration cannot inherit historical prizes.
        tx.set(cred(phone),{disabled:true,deletedAt:new Date()});
        tx.delete(customer(phone));
        tx.create(db.collection('_audit').doc(),{action,member:record.memberId||record.uid,staff:s.uid,at:new Date()});
      });
      return {ok:true};
    }
    throw new PublicError(403,'不允許此操作');
  }
  async function changeMemberPin(s,b,ip) {
    // Only the verified session selects the account. Never accept a target from the form.
    ensure(b.phone===undefined,'無法指定其他帳號',403);
    ensure(validPin(b.next) && b.next!==b.pin,'請設定與原密碼不同的 4～6 碼數字');
    await throttle('change-pin:'+ip,25);
    const ref=cred(s.phone);
    const old=await checkPassword(ref,b.pin);
    ensure(old.uid===s.uid,denied,401);
    // A new uid invalidates every old session. Keep the audit and request IDs stable.
    const replacement={...await protect(s.phone,b.next),memberId:s.memberId};
    await db.runTransaction(async tx=>{
      const live=(await tx.get(s.session)).data();
      ensure(live?.uid===s.uid && millis(live.until)>Date.now(),denied,401);
      ensure((await tx.get(ref)).data()?.uid===s.uid,denied,401);
      tx.set(ref,replacement);
      tx.delete(s.session);
      tx.create(db.collection('_audit').doc(),{action:'changeMemberPin',member:s.memberId,at:new Date()});
    });
    return {ok:true};
  }
  async function member(s,b) {
    const {phone}=s;
    const {action,game,choice,milestone}=b;
    const ref=customer(phone);
    return db.runTransaction(async tx=>{
      const record=(await tx.get(cred(phone))).data();
      const c=(await tx.get(ref)).data();
      ensure(c && record?.uid===s.uid,denied,401);
      const now=new Date();
      const grant=(name,type,label,months)=>{
        const expiry=new Date(now); expiry.setMonth(expiry.getMonth()+months);
        tx.create(db.collection('prizes').doc(),{name,type,claimed:true,redeemed:false,
          winner:{name:c.name||'貴賓',phone,ticketId:label+'-'+randomUUID().slice(0,8)},
          createdAt:now,expiresAt:expiry});
      };
      if(action==='report') {
        const {date,amount,bentoQty}=b;
        ensure(goodDate(date)&&date<=day(+now)&&count(amount,10000000)&&count(bentoQty,10000)&&amount+bentoQty>0);
        ensure(isId(b.requestId));
        const req=doc('pending_requests',digest(s.memberId+':report:'+b.requestId));
        if(!(await tx.get(req)).exists)tx.create(req,{customerId:phone,customerName:c.name||phone,date,
          amount,bentoQty,status:'pending',timestamp:now});
        return {ok:true};
      }
      if(action==='redeem') {
        ensure(isId(b.prizeId));
        const refPrize=doc('prizes',b.prizeId),p=(await tx.get(refPrize)).data();
        ensure(p?.winner?.phone===phone&&p.claimed===true&&!p.redeemed&&(!p.expiresAt||millis(p.expiresAt)>+now),
          '此獎品已核銷、過期或無法使用',409);
        tx.update(refPrize,{redeemed:true,redeemedAt:now});
        return {ok:true};
      }
      if(action==='reward') {
        ensure([10,15,20].includes(milestone) && isId(b.requestId));
        const once=doc('_redemptions',digest(s.memberId+':'+b.requestId));
        if((await tx.get(once)).exists)return {ok:true};
        const points=Number(c.points),used=c.redeemedMilestones||[];
        ensure(points>=milestone&&!used.map(Number).includes(milestone),'點數不足或已兌換',409);
        const settings=(await tx.get(doc('settings','loyalty'))).data()||{};
        const global=(await tx.get(doc('settings','global'))).data();
        ensure(['loyalty','both'].includes(global?.eventType??'both'),'集點活動未開放',409);
        grant('🎁 集點好禮：'+(settings[milestone]||'專屬好禮'),'loyalty_reward','LOYALTY-'+milestone+'PTS',6);
        tx.update(ref,milestone===20?{points:points-20,redeemedMilestones:[]}:{redeemedMilestones:[...used,milestone]});
        tx.create(once,{at:now});
        return {ok:true};
      }
      if(action==='game') {
        ensure(['dice','scratch','rps'].includes(game));
        const config=(await tx.get(doc('settings','games'))).data()?.[game];
        ensure(config?.enabled===true,'遊戲未開放',409);
        const last=c.gamesLastPlayed?.[game];
        ensure(!last || day(millis(last))!==day(+now),'今天已玩過，明天再來！',409);
        const result={};
        if(game==='dice') {
          result.player=randomInt(1,7);result.house=randomInt(1,7);result.win=result.player>result.house;
        }else if(game==='rps'){
          ensure([0,1,2].includes(choice));
          result.house=randomInt(3);
          if(choice===result.house)return {draw:true};
          result.win=(choice-result.house+3)%3===1;
        }else result.win=randomInt(100)<33;
        tx.update(ref,{['gamesLastPlayed.'+game]:now});
        if(result.win){
          const choices=(config.prizes||'').split(/[,，]/).map(p=>p.trim()).filter(Boolean);
          result.prize=choices.length?choices[randomInt(choices.length)]:'神秘小禮物';
          grant('🎮 挑戰禮：'+result.prize,'game_reward','GAME-'+game.toUpperCase(),1);
        }
        return result;
      }
      throw new PublicError(403,'不允許此操作');
    });
  }
  return async function run(b,token,ip) {
    const {action,phone,pin}=b;
    let sid;
    try {sid=await identify(token);}catch{throw new PublicError(401,denied);}
    ensure(isId(sid),denied,401);
    if(['login','register','manager'].includes(action)){
      const manager=action==='manager';
      if(!manager)ensure(validPhone(phone),failed,401);
      await throttle('ip:'+ip,40);
      if(action==='register')await throttle('register:'+ip,10);
      const record=action==='register'?await register(b):await checkPassword(manager?staffRef:cred(phone),pin);
      return newSession(sid,record,manager?'manager':'member',manager?null:phone);
    }
    if(action==='logout'){await doc('_sessions',sid).delete();return {ok:true};}
    const s=await requireSession(sid);
    if(s.role==='manager')return staff(s,b,ip);
    ensure(s.role==='member','無權限',403);
    if(action==='changeMemberPin')return changeMemberPin(s,b,ip);
    if(action==='report')await throttle('submit:'+s.memberId,15);
    return member(s,b);
  };
}
module.exports={makeService,PublicError};
