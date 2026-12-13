import React, { useState } from 'react';
import { Lock, ChevronDown } from 'lucide-react';
import { call, logout } from '../../config/member';

export default function ChangeMemberPin({theme}) {
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(e) {
    e.preventDefault();
    if(busy)return;
    const form=e.currentTarget;
    const fields=new FormData(form);
    const pin=fields.get('current');
    const next=fields.get('next');
    if(next!==fields.get('confirm'))return setError('兩次輸入的新密碼不一致，請重新確認。');
    if(pin===next)return setError('新密碼需與目前的密碼不同。');
    setBusy(true);
    setError('');
    try {
      await call('changeMemberPin',{pin,next});
    } catch(err) {
      form.elements.current.value='';
      setError(err.message);
      setBusy(false);
      return;
    }
    form.reset();
    window.alert('查詢密碼已修改，請用新密碼重新登入。');
    await logout().catch(()=>{});
  }
  return <section className="bg-white border rounded-2xl shadow-sm" style={{borderColor:theme.colors.cardBorder}}>
    <button type="button" disabled={busy} aria-expanded={open} aria-controls="change-member-pin"
      className="p-4 flex items-center gap-2 w-full text-base font-bold" style={{color:theme.colors.textDark}}
      onClick={()=>{setOpen(!open);setError('');}}>
      <Lock aria-hidden="true" size={18}/>修改查詢密碼
      <ChevronDown aria-hidden="true" size={18} className={open?'ml-auto rotate-180':'ml-auto'}/>
    </button>
    <div id="change-member-pin" hidden={!open}>
      {open&&<form onSubmit={submit} className="space-y-4 px-5 pb-5 text-base text-gray-800">
        <p className="text-sm leading-6 text-gray-600">請先輸入目前的密碼以驗證身分。修改完成後，所有裝置都需要重新登入。</p>
        {[['current','目前的查詢密碼'],['next','新密碼（4～6 碼數字）'],['confirm','再次輸入新密碼']].map(([key,label])=>
          <label key={key} className="block font-medium">{label}
            <input type="password" required name={key} className="block w-full mt-1.5 rounded-xl bg-gray-50 border border-gray-300 p-3"
              autoComplete={key==='current'?'current-password':'new-password'} inputMode={key==='current'?'text':'numeric'}
              maxLength={key==='current'?128:6} pattern={key==='current'?undefined:'[0-9]{4,6}'}
              title={key==='current'?undefined:'請輸入 4～6 碼數字'}/>
          </label>)}
        <p className="text-sm leading-6 text-gray-600">店長經驗證後可查看查詢密碼，請勿使用金融卡、手機解鎖或其他帳號的密碼。</p>
        {error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}
        <button disabled={busy} className="w-full rounded-xl p-3 font-bold text-white disabled:opacity-60" style={{backgroundColor:theme.colors.primary}}>{busy?'驗證中…':'確認修改並登出'}</button>
      </form>}
    </div>
  </section>;
}

