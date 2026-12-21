"use client";

import { createContext, Fragment, useContext, type ReactNode } from "react";
import { copyFor } from "@/lib/copy";
import type { StoryText } from "@/db/schema";

type Overrides = Partial<Record<string, StoryText>> | undefined;
const CopyContext = createContext<Overrides>(undefined);

/** Hands the admin's text overrides (settings.copy) to every component below it. */
export function CopyProvider({ copy, children }: { copy: Overrides; children: ReactNode }) {
  return <CopyContext.Provider value={copy}>{children}</CopyContext.Provider>;
}

/** c(key, vars) gives a text in the current language, the admin's version if there is one. */
// (The page that renders CopyProvider can't read it itself; it uses copyFor(config.copy, zh) instead.)
export function useCopy(zh: boolean) {
  return copyFor(useContext(CopyContext), zh);
}

/** A text with **bold** parts. */
export function Rich({ text }: { text: string }) {
  return <>{text.split("**").map((part, i) => i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>)}</>;
}
