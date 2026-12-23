"use client";

import { useEffect, useState } from "react";
import { CardWorkspace, type CardRecord } from "@/components/cards/card-workspace";
import { LocalModeBanner } from "@/components/ledger/local-mode-banner";
import { ALL_CARDS } from "@/lib/constants";
import { probeLedgerApi, useLocalLedger } from "@/lib/use-local-ledger";

export function CardsScreen({
  cards,
  activeCardId,
  serverAvailable,
}: {
  cards: CardRecord[];
  activeCardId: string;
  serverAvailable: boolean;
}) {
  const [localMode, setLocalMode] = useState(!serverAvailable);
  const { ledger, refresh } = useLocalLedger(localMode);

  useEffect(() => {
    if (!serverAvailable) {
      setLocalMode(true);
      return;
    }

    let cancelled = false;
    void probeLedgerApi().then((ok) => {
      if (!cancelled && !ok) {
        setLocalMode(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [serverAvailable]);

  if (localMode) {
    if (!ledger) {
      return (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500">
          Mahalliy kartalar yuklanmoqda...
        </div>
      );
    }

    const localActive =
      ledger.activeCardId !== ALL_CARDS &&
      ledger.cards.some((card) => card.id === ledger.activeCardId)
        ? ledger.activeCardId
        : ALL_CARDS;

    return (
      <div className="space-y-6">
        <LocalModeBanner />
        <CardWorkspace
          key="local-cards"
          cards={ledger.cards}
          activeCardId={localActive}
          localMode
          onLocalChange={refresh}
        />
      </div>
    );
  }

  return (
    <CardWorkspace cards={cards} activeCardId={activeCardId} />
  );
}
