"use client";

import { useCallback, useEffect, useState } from "react";
import {
  browserLedgerStorage,
  LOCAL_LEDGER_EVENT,
  readLocalLedger,
  type LocalLedger,
} from "@/lib/local-ledger";

export function useLocalLedger(enabled: boolean) {
  const [ledger, setLedger] = useState<LocalLedger | null>(null);

  const refresh = useCallback(() => {
    setLedger(readLocalLedger(browserLedgerStorage()));
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    refresh();
    window.addEventListener(LOCAL_LEDGER_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(LOCAL_LEDGER_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [enabled, refresh]);

  return { ledger, refresh };
}

export async function probeLedgerApi() {
  try {
    const response = await fetch("/api/ledger", { cache: "no-store" });
    return response.ok;
  } catch {
    return false;
  }
}
