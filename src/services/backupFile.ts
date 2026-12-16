import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { SQLiteDatabase } from "expo-sqlite";
import { Alert } from "react-native";
import { applyBackup, buildBackup, type BackupFile } from "../db/backup";
import { assertCanReplaceBackup } from "../db/restoreCore";
import { parseBackupFile } from "../domain/backupValidation";

const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

function checkedJson(backup: BackupFile) {
  const json = JSON.stringify(backup);
  // Em UTF-8 cada unidade UTF-16 ocupa no máximo três bytes. Evite alocar
  // outra cópia inteira do arquivo em aparelhos com pouca memória.
  let bytes = 0;
  if (json.length * 3 > MAX_IMPORT_BYTES) {
    for (const symbol of json) {
      const code = symbol.codePointAt(0)!;
      bytes += code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
      if (bytes > MAX_IMPORT_BYTES) break;
    }
  }
  if (bytes > MAX_IMPORT_BYTES) {
    throw new Error("A cópia excede o limite de restauração de 25 MB.");
  }
  return json;
}

function backupFileName(prefix: string): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  return `mototrack-${prefix}-${date}-${now.getTime()}.json`;
}

async function saveLocalBackup(
  backup: BackupFile,
  prefix: string,
): Promise<File> {
  const dir = new Directory(Paths.document, "backups");
  await dir.create({ intermediates: true, idempotent: true });

  const file = new File(dir, backupFileName(prefix));
  const json = checkedJson(backup);

  // Não sobrescrever um backup existente por engano.
  file.create({ intermediates: true, overwrite: false });
  file.write(json);

  // Verificação simples de gravação antes de oferecer restaurar dados.
  const readBack = await file.text();
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error("A cópia excede o limite de restauração de 25 MB.");
  }
  if (readBack !== json) {
    throw new Error("A cópia de segurança não pôde ser verificada.");
  }
  return file;
}

/**
 * Proteção adicional antes da reversão financeira. Uma falha ao gravar/verificar
 * a cópia aborta a operação. A cópia local NÃO substitui exportação externa.
 */
export async function saveReversalRecoveryBackup(db: SQLiteDatabase): Promise<string> {
  const copy = await saveLocalBackup(await buildBackup(db), "antes-de-reverter-lote");
  return copy.uri;
}

export async function saveImportRecoveryBackup(db: SQLiteDatabase): Promise<string> {
  const copy = await saveLocalBackup(await buildBackup(db), "antes-de-importar-lote");
  return copy.uri;
}

export async function saveCancellationRecoveryBackup(db: SQLiteDatabase): Promise<string> {
  const copy = await saveLocalBackup(await buildBackup(db), "antes-de-descartar-extrato");
  return copy.uri;
}

export async function exportBackup(db: SQLiteDatabase) {
  try {
    const file = await saveLocalBackup(await buildBackup(db), "backup");
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: "Exportar backup do Mototrack",
      });
    } else {
      Alert.alert(
        "Backup gerado",
        `Arquivo salvo em:\n${file.uri}\n\nGuarde outra cópia fora do aparelho.`,
      );
    }
  } catch (error: unknown) {
    console.error(error);
    Alert.alert("Erro ao exportar", errorMessage(error));
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Não foi possível concluir a operação.";
}

function readableDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString("pt-BR");
}

export function listRecoveryBackups(): File[] {
  const dir = new Directory(Paths.document, "backups");
  if (!dir.exists) return [];
  return dir.list().filter((entry): entry is File =>
    entry instanceof File && /^mototrack-antes-de-.+\.json$/.test(entry.name),
  ).sort((a, b) => (b.modificationTime ?? 0) - (a.modificationTime ?? 0));
}

export async function shareRecoveryBackup(file: File) {
  try {
    if (!await Sharing.isAvailableAsync()) throw new Error("Compartilhamento indisponível neste dispositivo.");
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      dialogTitle: "Compartilhar cópia de recuperação",
    });
  } catch (error) {
    Alert.alert("Cópia não compartilhada", errorMessage(error));
  }
}

export async function importBackupFromFile(db: SQLiteDatabase) {
  try {
    const selected = await DocumentPicker.getDocumentAsync({
      type: "application/json",
      copyToCacheDirectory: true,
    });
    if (selected.canceled) return;
    const asset = selected.assets?.[0];
    if (!asset?.uri) throw new Error("Não foi possível ler o arquivo selecionado.");
    await restoreBackupFile(db, new File(asset.uri));
  } catch (error) {
    Alert.alert("Backup rejeitado", errorMessage(error));
  }
}

export async function restoreBackupFile(db: SQLiteDatabase, file: File) {
  try {
    if (file.size > MAX_IMPORT_BYTES) {
      throw new Error("Arquivo muito grande para importação segura.");
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      throw new Error("O arquivo escolhido não é um JSON válido.");
    }

    // Validação completa de todos os registros antes de abrir confirmação.
    const backup = parseBackupFile(parsed);
    // Conferir o tamanho normalizado antes de substituir a base.
    checkedJson(backup);
    await assertCanReplaceBackup(db, backup);
    const current = await db.getFirstAsync<{ count: number; shifts: number; vehicles: number; logs: number; payments: number }>(
      `SELECT COUNT(*) AS count, (SELECT COUNT(*) FROM work_shifts) AS shifts,
        (SELECT COUNT(*) FROM vehicle_logs) AS logs,
        (SELECT COUNT(*) FROM shift_payments) AS payments,
        (SELECT COUNT(*) FROM vehicles) AS vehicles FROM transactions;`,
    );
    const warnings = [
      backup.version === 1 && "A versão 1 não contém fila, regras ou histórico bancário.",
      backup.version === 2 && "A versão 2 não contém histórico de cancelamentos e reversões.",
      backup.version < 5 && "Esta versão não contém veículos ou turnos. Os atuais serão removidos.",
      backup.version < 7 && "Esta versão não contém abastecimentos ou manutenções. O diário atual será removido.",
      backup.version < 6 && "Esta versão não contém vínculos de repasse. Os vínculos atuais serão removidos.",
    ].filter(Boolean);

    Alert.alert(
      "Confirmar restauração",
      [
        `Backup de ${readableDate(backup.exportedAt)} com ${backup.transactions.length} lançamentos, ${backup.bankImportRows.length} movimentações de extrato, ${backup.bankImportRules.length} regras, ${backup.shiftData.vehicles.length} veículos, ${backup.vehicleLogs.length} registros no diário, ${backup.shiftData.shifts.length} turnos e ${backup.payments.length} vínculos de repasse.`,
        `A restauração substituirá todos os dados atuais, inclusive ${current?.count ?? 0} lançamentos (ativos e excluídos), ${current?.vehicles ?? 0} veículos, ${current?.logs ?? 0} registros no diário, ${current?.shifts ?? 0} turnos com suas revisões e ${current?.payments ?? 0} vínculos de repasse.`,
        ...warnings,
        "Uma cópia local de recuperação será salva e verificada antes da substituição. Deseja continuar?",
      ].join("\n\n"),
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Criar cópia e restaurar",
          style: "destructive",
          onPress: async () => {
            try {
              const recovery = await saveLocalBackup(
                await buildBackup(db),
                "antes-de-restaurar",
              );

              // Se não foi possível salvar/verificar a cópia, nunca começa
              // a substituição. No SQLite, falhas de escrita fazem rollback.
              await applyBackup(db, backup);

              Alert.alert(
                "Restauração concluída",
                `Os dados foram importados.\n\nCópia anterior preservada em:\n${recovery.uri}\n\nRecomendamos guardar também uma cópia fora do aparelho.`,
              );
            } catch (error: unknown) {
              console.error(error);
              Alert.alert(
                "Restauração não concluída",
                `${errorMessage(error)}\n\nVerifique os dados e a pasta de backups antes de tentar novamente.`,
              );
            }
          },
        },
      ],
    );
  } catch (error: unknown) {
    console.error(error);
    Alert.alert("Backup rejeitado", errorMessage(error));
  }
}
