import React from "react";
import { useNavigate } from "react-router-dom";
import { useLang } from "../i18n";

// intent: "login" or "register"
const AuthChoice = ({ intent }) => {
  const { t } = useLang();
  const navigate = useNavigate();
  const isLogin = intent === "login";

  // e.g. /login/worker or /register/shopkeeper
  const handleChoice = (role) => navigate(`/${intent}/${role}`);

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center max-w-4xl mx-auto px-6 py-12">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 mb-4">
          {isLogin ? t("auth.loginTitle") : t("auth.registerTitle")}
        </h1>
        <p className="text-gray-500 text-lg font-medium">
          {isLogin ? t("auth.loginSub") : t("auth.registerSub")}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
        {/* Worker Choice */}
        <div
          onClick={() => handleChoice("worker")}
          className="group cursor-pointer bg-white p-10 rounded-[40px] border border-gray-100 shadow-sm hover:shadow-2xl hover:border-purple-200 transition-all duration-500 flex flex-col items-center text-center transform hover:-translate-y-2"
        >
          <div className="w-24 h-24 bg-purple-100 rounded-[32px] flex items-center justify-center mb-8 group-hover:bg-purple-600 group-hover:rotate-6 transition-all duration-500">
            <svg
              className="w-12 h-12 text-purple-600 group-hover:text-white transition-colors"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              ></path>
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3 group-hover:text-purple-700 transition-colors">
            {t("role.worker")}
          </h2>
          <p className="text-gray-500 font-medium mb-8 leading-relaxed">
            {isLogin ? t("auth.workerLoginText") : t("auth.workerRegisterText")}
          </p>
          <button className="bg-gray-50 text-gray-700 px-8 py-3 rounded-full font-bold group-hover:bg-purple-600 group-hover:text-white transition-all shadow-sm">
            {isLogin ? t("auth.loginAsWorker") : t("auth.iamWorker")}
          </button>
        </div>

        {/* Shopkeeper Choice */}
        <div
          onClick={() => handleChoice("shopkeeper")}
          className="group cursor-pointer bg-white p-10 rounded-[40px] border border-gray-100 shadow-sm hover:shadow-2xl hover:border-orange-200 transition-all duration-500 flex flex-col items-center text-center transform hover:-translate-y-2"
        >
          <div className="w-24 h-24 bg-orange-100 rounded-[32px] flex items-center justify-center mb-8 group-hover:bg-orange-500 group-hover:-rotate-6 transition-all duration-500">
            <svg
              className="w-12 h-12 text-orange-600 group-hover:text-white transition-colors"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              ></path>
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3 group-hover:text-orange-700 transition-colors">
            {t("role.shopkeeper")}
          </h2>
          <p className="text-gray-500 font-medium mb-8 leading-relaxed">
            {isLogin ? t("auth.shopLoginText") : t("auth.shopRegisterText")}
          </p>
          <button className="bg-gray-50 text-gray-700 px-8 py-3 rounded-full font-bold group-hover:bg-orange-500 group-hover:text-white transition-all shadow-sm">
            {isLogin ? t("auth.loginAsShop") : t("auth.iamShopkeeper")}
          </button>
        </div>
      </div>

      <div className="mt-16 text-center">
        {isLogin ? (
          <p className="text-sm font-bold text-gray-400">
            {t("auth.newHere")}{" "}
            <button
              onClick={() => navigate("/register")}
              className="text-purple-600 hover:underline"
            >
              {t("auth.createAccount")}
            </button>
          </p>
        ) : (
          <p className="text-sm font-bold text-gray-400">
            {t("auth.haveAccount")}{" "}
            <button
              onClick={() => navigate("/login")}
              className="text-purple-600 hover:underline"
            >
              {t("auth.loginHere")}
            </button>
          </p>
        )}
        <button
          onClick={() => navigate("/")}
          className="mt-6 text-xs text-gray-400 hover:text-gray-600 transition-colors uppercase tracking-widest font-black"
        >
          ← {t("common.backHome")}
        </button>
      </div>
    </div>
  );
};

export default AuthChoice;
