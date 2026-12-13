import React from "react";
import { Store, Utensils } from "lucide-react";
import Header from "./components/ui/Header";
import { MenuView, OrderLink, StoreInfo } from "./components/PublicStorefrontContent";
import { THEMES } from "./config/constants";

// The public routes remain independent of Firebase during loyalty maintenance.
export default function PublicStorefront() {
  const isMenu = /^\/menu\/?$/.test(window.location.pathname);
  const theme = isMenu ? THEMES.daily : THEMES.christmas;
  const goHome = () => window.location.assign("/");

  return (
    <div className={"min-h-screen font-sans bg-gradient-to-br text-base md:text-lg " + theme.colors.bgGradient}
         style={{ color: theme.colors.textMain }}>
      <Header view="landing" setView={goHome} theme={theme} />
      <main className="max-w-lg md:max-w-5xl mx-auto p-4 md:p-8 pb-24 md:pb-12 relative z-10">
        {isMenu ? <MenuView goBack={goHome} theme={theme} /> : (
          <div className="flex flex-col items-center pt-4 md:pt-10 px-2 space-y-8">
            <div className="p-[6px] rounded-full shadow-2xl w-40 h-40 md:w-56 md:h-56 relative"
                 style={{ background: "linear-gradient(to right, " + theme.colors.primary + ", " + theme.colors.secondary + ")" }}>
              <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-white">
                <img src={theme.logo} alt="木木營養食" className="w-full h-full object-cover scale-150"
                     onError={(event) => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.classList.remove("hidden"); }} />
                <Store aria-hidden="true" className="hidden w-12 h-12 text-gray-400" />
              </div>
              <theme.icon aria-hidden="true" className="absolute -top-1 -right-1 rotate-12 w-12 h-12 md:w-16 md:h-16 drop-shadow-md" style={{ color: theme.colors.primary }} />
            </div>
            <h2 className="text-center text-3xl md:text-5xl font-extrabold leading-tight drop-shadow-lg text-white">
              歡迎光臨<br /><span className="inline-block mt-2" style={{ color: theme.colors.accent }}>木木</span>營養食！
            </h2>
            <div className="w-full max-w-md space-y-3">
              <OrderLink theme={theme} />
              <a href="/menu" className="flex w-full items-center justify-center gap-2 rounded-xl border-2 bg-white px-4 py-2.5 text-base font-bold transition hover:brightness-95 active:scale-[0.98]"
                 style={{ borderColor: theme.colors.accent, color: theme.colors.textDark }}>
                <Utensils aria-hidden="true" className="h-5 w-5" /> 查看美味菜單
              </a>
              <p role="status" className="text-sm text-center bg-white rounded-xl px-3 py-2"
                 style={{ color: theme.colors.textDark }}>
                會員集點與查詢暫停維護，菜單與線上訂餐照常。
              </p>
            </div>
            <StoreInfo theme={theme} />
          </div>
        )}
      </main>
    </div>
  );
}
