import React from "react";
import { ArrowLeft, ArrowRight, MapPin, Phone, ShoppingBag, Store, Utensils } from "lucide-react";
import { MENU_URL, ORDER_URL } from "../config/constants";

export function OrderLink({ theme }) {
  return (
    <a href={ORDER_URL}
       className="flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 shadow-lg transition hover:brightness-95 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current md:px-5"
       style={{ backgroundColor: theme.colors.accent, color: theme.colors.textDark }}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/60">
        <ShoppingBag aria-hidden="true" className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-lg font-extrabold md:text-xl">線上點餐・預訂</span>
        <span className="block text-sm font-medium">先訂餐盒，到店取餐</span>
      </span>
      <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />
    </a>
  );
}

export function MenuView({ goBack, theme }) {
  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <button onClick={goBack} className="flex items-center gap-2 font-bold hover:opacity-80 mb-2 px-3 py-2 rounded-lg hover:bg-white/10 transition-colors text-white">
        <ArrowLeft className="w-6 h-6" /> 返回
      </button>
      <div className="bg-white p-4 md:p-8 rounded-3xl shadow-xl border-2" style={{ borderColor: theme.colors.cardBorder }}>
        <h2 className="text-2xl md:text-3xl font-bold mb-6 flex items-center gap-3 border-b-2 pb-4" style={{ color: theme.colors.textDark }}>
          <Utensils className="w-8 h-8" style={{ color: theme.colors.primary }} /> 木木營養食 美味菜單
        </h2>
        <div className="mx-auto mb-6 max-w-md">
          <OrderLink theme={theme} />
        </div>
        <div className="flex justify-center bg-gray-50 rounded-2xl overflow-hidden min-h-[300px] md:min-h-[500px] items-center border border-dashed border-gray-300">
          <img src={MENU_URL} alt="店內菜單" className="max-w-full h-auto object-contain shadow-sm" onError={(e) => { e.target.onerror = null; e.target.src = "https://placehold.co/600x800?text=Menu+Image+Not+Found"; }} />
        </div>
        <p className="text-center text-sm md:text-base mt-6 py-2 rounded-lg" style={{ backgroundColor: theme.colors.cardBg, color: theme.colors.textDark }}>* 餐點內容依現場供應為主，圖片僅供參考</p>
      </div>
    </div>
  );
}

export function StoreInfo({ theme }) {
  return (
      <div className="mt-8 w-full max-w-md bg-black/40 backdrop-blur-md p-4 rounded-2xl shadow-lg border border-white/20 text-center space-y-3 z-10 relative text-white">
        <h3 className="font-bold border-b border-white/20 pb-2 mb-2 flex items-center justify-center gap-2" style={{ color: theme.colors.accent }}>
            <Store className="w-4 h-4" /> 店家資訊
        </h3>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-center gap-2">
            <Phone className="w-5 h-5 flex-shrink-0" style={{ color: theme.colors.accent }} />
            <span className="font-medium text-white/80">餐盒訂購專線：</span>
            <a href="tel:0903282278" className="font-bold hover:text-white transition-colors border-b border-dashed" style={{ color: theme.colors.accent }}>0903-282278</a>
          </div>
          <div className="flex items-start justify-center gap-2">
            <MapPin className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: theme.colors.success }} />
            <div className="text-left"><span className="font-medium text-white/80">地址：</span> <a href="https://www.google.com/maps/search/?api=1&query=台中市北區文心路四段198-1號" target="_blank" rel="noreferrer" className="hover:text-white transition-colors" style={{ color: theme.colors.accent }}>台中市北區文心路四段198-1號</a></div>
          </div>
        </div>
      </div>
  );
}
