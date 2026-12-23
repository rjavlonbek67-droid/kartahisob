"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  parseTransactionForm,
  signedAmount,
} from "@/lib/transaction-validation";

export type TransactionActionState = {
  error?: string;
  success?: string;
};

function refreshLedger() {
  revalidatePath("/transactions");
  revalidatePath("/cards");
  revalidatePath("/");
}

export async function createTransaction(
  _prev: TransactionActionState,
  formData: FormData,
): Promise<TransactionActionState> {
  const parsed = parseTransactionForm(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const card = await tx.card.findUnique({ where: { id: parsed.cardId } });
      if (!card) {
        throw new Error("Karta topilmadi.");
      }

      await tx.transaction.create({ data: parsed });
      await tx.card.update({
        where: { id: parsed.cardId },
        data: { balance: { increment: signedAmount(parsed.type, parsed.amount) } },
      });
    });
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Amalni saqlab bo'lmadi.",
    };
  }

  refreshLedger();
  return { success: "Amal saqlandi." };
}

export async function updateTransaction(
  _prev: TransactionActionState,
  formData: FormData,
): Promise<TransactionActionState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { error: "Amal identifikatori yo'q." };
  }

  const parsed = parseTransactionForm(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findUnique({ where: { id } });
      if (!existing) {
        throw new Error("Amal topilmadi.");
      }

      const nextCard = await tx.card.findUnique({ where: { id: parsed.cardId } });
      if (!nextCard) {
        throw new Error("Karta topilmadi.");
      }

      await tx.card.update({
        where: { id: existing.cardId },
        data: {
          balance: {
            increment: -signedAmount(existing.type, existing.amount),
          },
        },
      });

      await tx.transaction.update({
        where: { id },
        data: parsed,
      });

      await tx.card.update({
        where: { id: parsed.cardId },
        data: {
          balance: { increment: signedAmount(parsed.type, parsed.amount) },
        },
      });
    });
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Amalni yangilab bo'lmadi.",
    };
  }

  refreshLedger();
  return { success: "Amal yangilandi." };
}

export async function deleteTransaction(formData: FormData) {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return;
  }

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findUnique({ where: { id } });
      if (!existing) {
        return;
      }

      await tx.transaction.delete({ where: { id } });
      await tx.card.update({
        where: { id: existing.cardId },
        data: {
          balance: {
            increment: -signedAmount(existing.type, existing.amount),
          },
        },
      });
    });
  } catch {
    return;
  }

  refreshLedger();
}
