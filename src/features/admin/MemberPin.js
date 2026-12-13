import React, { useState, useEffect, useRef } from 'react';
import { call } from '../../config/member';

export default function MemberPin({ phone, onClose }) {
  const [password,setPassword]=useState('');
  const [visible,setVisible]=useState(null);
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState('');
  const close=useRef(onClose);
  close.current=onClose;
  useEffect(()=>{
    const hide=()=>close.current();
    const escape=e=>{if(e.key==='Escape')hide();};
    const timer=setTimeout(hide,visible===null?60000:10000);
    window.addEventListener('keydown',escape);
    window.addEventListener('blur',hide);
    document.addEventListener('visibilitychange',hide);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener('keydown',escape);
      window.removeEventListener('blur',hide);
      document.removeEventListener('visibilitychange',hide);
    };
  },[visible]);
  async function submit(e) {
    e.preventDefault();
    if(busy)return;
    setBusy(true);setMsg('');setPassword('');
    try {setVisible((await call('reveal',{phone,pin:password})).pin);}
    catch(err){setMsg(err.message);}
    finally{setBusy(false);}
  }
  return <div onClick={onClose} className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4">
    <section role="dialog" aria-modal="true" aria-label="查看查詢密碼" onClick={e=>e.stopPropagation()} className="w-full max-w-sm bg-white rounded-2xl p-6 text-gray-800 shadow-xl">
      <h3 className="text-lg font-bold">會員查詢密碼</h3>
      <p className="mt-2 mb-4">{phone}</p>
      {visible===null?<form onSubmit={submit}>
        <p className="text-sm text-gray-600 mb-3">請先核對顧客身分。查閱時間和對象會留存紀錄。</p>
        <input aria-label="再次輸入店長密碼" type="password" required autoFocus autoComplete="off" value={password} onChange={e=>setPassword(e.target.value)} placeholder="再次輸入店長密碼" className="border w-full rounded-xl p-3" />
        {msg&&<div role="alert" className="mt-2 text-red-700">{msg}</div>}
        <button disabled={busy} className="mt-4 bg-gray-800 rounded-xl p-3 text-white font-bold w-full">{busy?'驗證中…':'驗證並查看'}</button>
      </form>:<><p className="text-3xl text-center font-bold tracking-widest my-5">{visible}</p><p className="text-center text-sm">10 秒後自動隱藏</p></>}
      <button type="button" className="mt-3 p-2 w-full underline" onClick={onClose}>關閉</button>
    </section>
  </div>;
}
