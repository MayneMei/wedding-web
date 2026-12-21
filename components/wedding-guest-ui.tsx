"use client";

import { useEffect, useState } from "react";

export function useWeddingLanguage() {
  const [zh, setZh] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("wedding-language"); } catch { /* Use browser language if storage is unavailable. */ }
    setZh(saved ? saved === "zh" : navigator.language.toLowerCase().startsWith("zh"));
  }, []);

  useEffect(() => {
    document.documentElement.lang = zh ? "zh-Hans" : "en";
  }, [zh]);

  function toggle() {
    try { localStorage.setItem("wedding-language", zh ? "en" : "zh"); } catch { /* The language switch also works without storage. */ }
    setZh(!zh);
  }

  return { zh, toggle };
}

// One switch for the whole site: the lit side is the language you are reading.
export function LanguageSwitch({ zh, toggle }: { zh: boolean; toggle: () => void }) {
  return <button type="button" role="switch" aria-checked={zh} className="lang-switch" data-zh={zh} onClick={toggle}
    aria-label={zh ? "中文 / English" : "English / 中文"}>
    <span className="lang-switch-thumb" aria-hidden="true" />
    <span lang="zh" className={zh ? "on" : ""}>中文</span>
    <span lang="en" className={zh ? "" : "on"}>EN</span>
  </button>;
}
