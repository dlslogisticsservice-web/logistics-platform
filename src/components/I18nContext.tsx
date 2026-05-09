'use client';

import { createContext, useContext, useEffect, useState } from "react";

import en from "@/locales/en.json";
import ar from "@/locales/ar.json";

const translations: any = { en, ar };

function resolveKey(obj: Record<string, any>, key: string): string | undefined {
  if (!obj) return undefined;
  if (Object.prototype.hasOwnProperty.call(obj, key)) {
    return obj[key] as string;
  }

  const parts = key.split(".");
  let current: any = obj;

  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }

  return typeof current === "string" ? current : undefined;
}

type I18nType = {
  language: string;
  setLanguage: (lang: string) => void;
  t: (key: string) => string;
};

const I18nContext = createContext<I18nType | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("lang");
    const nextLanguage = stored === "ar" ? "ar" : "en";
    setLanguageState(nextLanguage);

    document.documentElement.dir = nextLanguage === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = nextLanguage;
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) {
      return;
    }

    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;
  }, [language, ready]);

  const setLanguage = (lang: string) => {
    const safeLang = lang === "ar" ? "ar" : "en";
    setLanguageState(safeLang);
    localStorage.setItem("lang", safeLang);

    document.documentElement.dir = safeLang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = safeLang;
  };

  // 🔥 translate
  const t = (key: string) => {
    const translated = resolveKey(translations[language], key);
    return translated || key;
  };

  if (!ready) {
    return null;
  }

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useTranslation() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useTranslation must be used inside I18nProvider");
  }
  return ctx;
}