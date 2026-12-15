import { Platform } from "react-native";
import type { SQLiteDatabase } from "expo-sqlite";
import type { BackupFile } from "../domain/backupValidation";
import { readBackup, replaceTransactions } from "./restoreCore";

export type { BackupFile };

async function inTransaction(
  db: SQLiteDatabase,
  task: (tx: SQLiteDatabase) => Promise<void>,
): Promise<void> {
  if (Platform.OS === "web") {
    return db.withTransactionAsync(() => task(db));
  }
  return db.withExclusiveTransactionAsync(task);
}

// Uma leitura consistente inclui o turno, suas revisões e os lançamentos vinculados.
export async function buildBackup(db: SQLiteDatabase): Promise<BackupFile> {
  let backup: BackupFile | undefined;
  await inTransaction(db, async tx => {
    backup = await readBackup(tx);
  });
  if (!backup) throw new Error("Não foi possível ler o banco para a cópia.");
  return backup;
}

/**
 * Restauração atômica: se algum INSERT falhar, o DELETE é revertido.
 * No Android/iOS, transação exclusiva impede que consultas externas
 * entrem acidentalmente na transação da restauração.
 *
 * O backup de recuperação pré-restauração é criado pela camada de serviço
 * ANTES de invocar esta função. Nunca usar diretamente pela UI.
 */
export async function applyBackup(
  db: SQLiteDatabase,
  input: unknown,
): Promise<void> {
  await inTransaction(db, tx => replaceTransactions(tx, input));
}
