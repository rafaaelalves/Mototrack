import type { SQLiteDatabase } from "expo-sqlite";
import { parseVehicleLogs, type VehicleLog } from "../domain/vehicleLog.ts";
import type { Vehicle } from "../domain/shifts";
import { inTransaction } from "./shifts.ts";

type Reader = Pick<SQLiteDatabase, "getAllAsync">;
type Writer = Pick<SQLiteDatabase, "runAsync">;

const conflict = "O registro mudou ou foi excluído. Atualize o diário e tente novamente.";

// O validador do backup confere o diário junto com os veículos exportados.
export async function readLogSnapshots(db: Reader): Promise<unknown[]> {
  const rows = await db.getAllAsync<{ id: string; vehicleId: string; snapshot: string }>(
    "SELECT id, vehicleId, snapshot FROM vehicle_logs ORDER BY rowid",
  );
  return rows.map(({ id, vehicleId, snapshot }) => {
    const log = JSON.parse(snapshot);
    if (log?.id !== id || log.vehicleId !== vehicleId) {
      throw new Error("Registro do diário incompatível com o veículo salvo.");
    }
    return log;
  });
}

async function readVehicles(db: Reader) {
  return db.getAllAsync<Pick<Vehicle, "id">>("SELECT id FROM vehicles");
}

export async function readVehicleLogs(db: Reader): Promise<VehicleLog[]> {
  return parseVehicleLogs(await readLogSnapshots(db), await readVehicles(db));
}

// A restauração já validou todos os registros e abriu uma transação.
export async function insertVehicleLog(db: Writer, log: VehicleLog) {
  await db.runAsync(
    "INSERT INTO vehicle_logs (id, vehicleId, snapshot) VALUES (?, ?, ?)",
    [log.id, log.vehicleId, JSON.stringify(log)],
  );
}

export function saveVehicleLog(db: SQLiteDatabase, log: VehicleLog, previous?: VehicleLog) {
  return inTransaction(db, async (tx) => {
    const vehicles = await readVehicles(tx);
    const logs = parseVehicleLogs(await readLogSnapshots(tx), vehicles);
    if (previous && (previous.id !== log.id || previous.vehicleId !== log.vehicleId)) {
      throw new Error(conflict);
    }
    const [checked] = parseVehicleLogs(
      [log, ...logs.filter((item) => item.id !== previous?.id)],
      vehicles,
    );
    if (!previous) return insertVehicleLog(tx, checked);
    const [original] = parseVehicleLogs([previous], vehicles);
    const result = await tx.runAsync(
      "UPDATE vehicle_logs SET snapshot=? WHERE id=? AND snapshot=?",
      [JSON.stringify(checked), checked.id, JSON.stringify(original)],
    );
    if (result.changes !== 1) throw new Error(conflict);
  });
}

export function deleteVehicleLog(db: SQLiteDatabase, log: VehicleLog) {
  return inTransaction(db, async (tx) => {
    const [original] = parseVehicleLogs([log], await readVehicles(tx));
    const result = await tx.runAsync(
      "DELETE FROM vehicle_logs WHERE id=? AND snapshot=?",
      [original.id, JSON.stringify(original)],
    );
    if (result.changes !== 1) throw new Error(conflict);
  });
}
