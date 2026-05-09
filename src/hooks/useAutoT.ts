'use client';

import { useTranslation } from "@/components/I18nContext";
import { autoTranslate } from "@/utils/translate";

export function useAutoT() {
  const { t } = useTranslation();

  const at = (text: string) => {
    const key = autoTranslate(text);
    return t(key);
  };

  return at;
}