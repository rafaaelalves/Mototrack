import { useCallback, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  Keyboard,
  Text,
  View,
  Platform,
  Switch,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import DateTimePicker from "@react-native-community/datetimepicker";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { readShiftData, saveVehicle } from "@/src/db/shifts";
import {
  deleteVehicleLog,
  readVehicleLogs,
  saveVehicleLog,
} from "@/src/db/vehicleLog";
import {
  analyzeDiary,
  fuelText,
  analyzeVehicle,
  type VehicleLog,
} from "@/src/domain/vehicleLog";
import type { Vehicle, Rates } from "@/src/domain/shifts";
import { Button, Field, day, id, money, s } from "@/src/ui/shifts/Screen";
import { decimal, localDay } from "@/src/ui/shifts/fields";
import {
  applyRate,
  initialLog,
  serviceStatus,
  toLog,
} from "@/src/ui/shifts/vehicleForm";

type Form = { kind: VehicleLog["kind"]; previous?: VehicleLog };
type Data = { vehicle: Vehicle; logs: VehicleLog[] };
const today = () => localDay(new Date());
const asDate = (iso: string) => new Date(iso + "T12:00:00");
function warn(e: unknown) {
  Alert.alert(
    "Confira os dados",
    e instanceof Error ? e.message : "Não foi possível concluir.",
  );
}

function DateChoice({
  value,
  future = false,
  label,
  change,
}: {
  value: string | null;
  future?: boolean;
  label: string;
  change: (s: string) => void;
}) {
  const [open, set] = useState(false);
  return (
    <>
      <Button
        label={label + (value ? " · " + day(value) : "")}
        press={() => set(true)}
      />
      {open && (
        <DateTimePicker
          mode="date"
          value={asDate(value ?? today())}
          maximumDate={future ? undefined : asDate(today())}
          onChange={(event, d) => {
            if (Platform.OS !== "ios") set(false);
            if (d && event.type === "set") change(localDay(d));
          }}
        />
      )}
      {open && Platform.OS === "ios" && (
        <Button label="Pronto" press={() => set(false)} />
      )}
    </>
  );
}

function RecordForm({
  form,
  data,
  save,
  remove,
}: {
  form: Form;
  data: Data;
  save: (v: VehicleLog) => void;
  remove: (v: VehicleLog) => void;
}) {
  const { kind, previous } = form;
  const [d, set] = useState(() => initialLog(kind, today(), previous));
  const fuel = kind === "fuel";
  const { latestKm, services } = analyzeVehicle(data.logs, data.vehicle.id);
  return (
    <View style={s.card}>
      <Text style={s.title}>{fuel ? "Abastecimento" : "Manutenção"}</Text>
      <Text style={s.body}>
        Registro para cálculo. O caixa permanece igual.
      </Text>
      <DateChoice
        label="Data"
        value={d.dateISO}
        change={(dateISO) => set({ ...d, dateISO })}
      />
      <Field
        label="Hodômetro da moto (km inteiros)"
        value={d.km}
        set={(km) => set({ ...d, km })}
      />
      <Text style={s.body}>
        Use a quilometragem total do painel, sem pontos.
        {latestKm !== null ? " Última leitura · " + latestKm + " km" : ""}
      </Text>
      {fuel ? (
        <>
          <Field
            label="Litros abastecidos"
            value={d.liters}
            set={(liters) => set({ ...d, liters })}
          />
          <Field
            label="Tipo de combustível (opcional)"
            text
            value={d.fuelType}
            set={(fuelType) => set({ ...d, fuelType })}
          />
          <Field
            label="Barras antes de abastecer (opcional)"
            value={d.barsBefore}
            set={(barsBefore) => set({ ...d, barsBefore })}
          />
          <Text style={s.bold}>Completou o tanque?</Text>
          <View style={s.row}>
            {([true, false, "unknown"] as const).map((full) => (
              <Button
                key={String(full)}
                primary={d.full === full}
                label={full === "unknown" ? "Não sei" : full ? "Sim" : "Não"}
                press={() => set({ ...d, full })}
              />
            ))}
          </View>
          {d.full === "unknown" && (
            <Text style={s.body}>
              Só um tanque cheio confirmado fecha a medição de consumo.
            </Text>
          )}
          <View style={[s.row, { alignItems: "center" }]}>
            <Switch
              accessibilityLabel="Faltou registrar abastecimento"
              value={d.restart}
              onValueChange={(restart) => set({ ...d, restart })}
            />
            <Text style={[s.body, { flex: 1 }]}>
              Pulei um abastecimento. Reiniciar a medição a partir do próximo
              tanque completo, incluindo este se estiver cheio.
            </Text>
          </View>
        </>
      ) : (
        <>
          <Field
            label="Serviço realizado"
            text
            value={d.name}
            set={(name) => set({ ...d, name })}
          />
          {!!services.length && (
            <>
              <Text style={s.body}>Repetir serviço e intervalo</Text>
              <View style={s.row}>
                {services.map((x) => (
                  <Button
                    key={x.id}
                    label={x.name}
                    press={() =>
                      set({
                        ...d,
                        name: x.name,
                        interval: decimal(x.intervalKm, 0),
                      })
                    }
                  />
                ))}
              </View>
            </>
          )}
          <Field
            label="Repetir a cada quantos km? (opcional)"
            value={d.interval}
            set={(interval) => set({ ...d, interval })}
          />
          <DateChoice
            future
            label="Próxima revisão (opcional)"
            value={d.dueDate}
            change={(dueDate) => set({ ...d, dueDate })}
          />
          {d.dueDate && (
            <Button
              label="Remover prazo"
              press={() => set({ ...d, dueDate: null })}
            />
          )}
          <Text style={s.body}>
            Use o intervalo indicado para sua moto. Com dois limites, vale o que
            chegar primeiro. Se a manutenção estiver incluída no aluguel,
            informe zero no valor pago.
          </Text>
        </>
      )}
      <Field
        label="Total pago (R$)"
        value={d.amount}
        set={(amount) => set({ ...d, amount })}
      />
      <Button
        primary
        label={previous ? "Salvar correção" : "Salvar registro"}
        press={() => {
          Keyboard.dismiss();
          try {
            if (d.dateISO > today())
              throw Error(
                "Use a data em que o serviço ou abastecimento ocorreu.",
              );
            save(toLog(d, previous?.id ?? id(), data.vehicle.id));
          } catch (e) {
            warn(e);
          }
        }}
      />
      {previous && (
        <Button
          danger
          label="Excluir registro"
          press={() =>
            Alert.alert(
              "Excluir do diário?",
              previous.kind === "fuel"
                ? "Excluir um abastecimento real distorce o consumo. Se faltar uma leitura, marque o reinício no abastecimento seguinte. O perfil e o caixa serão mantidos."
                : "O cálculo será atualizado. O perfil e o caixa serão mantidos.",
              [
                { text: "Cancelar" },
                {
                  text: "Excluir",
                  style: "destructive",
                  onPress: () => remove(previous),
                },
              ],
            )
          }
        />
      )}
    </View>
  );
}

function Overview({
  data,
  edit,
  apply,
}: {
  data: Data;
  edit: (form: Form) => void;
  apply: (vehicle: Vehicle) => void;
}) {
  const { vehicle: v, logs } = data;
  const { summary: a, fills, referenceKm } = analyzeDiary(logs, v.id);
  const [limit, more] = useState(12);
  const [copy, showCopy] = useState(false);
  const lastFuel = logs.find((x) => x.kind === "fuel");
  function rate(key: keyof Rates, label: string, unit: string) {
    const value = a[key],
      current = v[key];
    const display = (n: number | null) =>
      n === null ? "sem valor" : decimal(n, 3) + " " + unit;
    return (
      <View style={{ gap: 6 }}>
        <Text style={s.bold}>{label}</Text>
        <Text style={s.body}>Perfil · {display(current)}</Text>
        {value !== null && (
          <Text style={s.notice}>Sugestão · {display(value)}</Text>
        )}
        {value !== null && value !== current && (
          <Button
            label={"Usar " + display(value)}
            press={() =>
              Alert.alert(
                "Atualizar " + v.name + "?",
                label +
                  " · " +
                  display(current) +
                  " → " +
                  display(value) +
                  ". A mudança vale para novos turnos. Os já registrados mantêm os valores anteriores.",
                [
                  { text: "Cancelar" },
                  {
                    text: "Atualizar perfil",
                    onPress: () => apply(applyRate(v, key, value)),
                  },
                ],
              )
            }
          />
        )}
      </View>
    );
  }
  return (
    <>
      <View style={s.card}>
        <Text style={s.title}>
          {v.name}
          {v.ownership === "rented"
            ? " · Alugado"
            : v.ownership === "owned"
              ? " · Próprio"
              : ""}
        </Text>
        <Text style={s.body}>
          {a.latestKm === null
            ? "Comece com a leitura do painel."
            : "Última leitura · " + a.latestKm + " km"}{" "}
          O diário não cria despesas no extrato.
        </Text>
        <View style={s.row}>
          <Button
            label="+ Abastecer"
            primary
            press={() => edit({ kind: "fuel" })}
          />
          <Button
            label="+ Manutenção"
            press={() => edit({ kind: "service" })}
          />
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.title}>Consumo medido</Text>
        {a.start && a.end && a.consumptionMilli !== null ? (
          <>
            <Text style={s.total}>{decimal(a.consumptionMilli, 3)} km/l</Text>
            <Text style={s.body}>
              {day(a.start.dateISO)} a {day(a.end.dateISO)} · {a.cycles}{" "}
              {a.cycles === 1 ? "intervalo" : "intervalos"} entre tanques cheios
            </Text>
            <Text style={s.bold}>
              {a.km} km ÷ {decimal(a.litersMilli, 3)} litros
            </Text>
            <Text style={s.body}>
              Combustível no período · {money(a.fuelCents)} · R${" "}
              {decimal(a.observedMilli, 3)}/km
            </Text>
            {!!v.priceMilli && !!v.consumptionMilli && (
              <Text style={s.body}>
                Estimativa do perfil atual · R${" "}
                {decimal(
                  Math.round((v.priceMilli * 1000) / v.consumptionMilli),
                  3,
                )}
                /km
              </Text>
            )}
            {lastFuel?.id !== a.end.id && (
              <Text style={s.notice}>
                Os litros após o último tanque cheio entram na próxima medição.
              </Text>
            )}
          </>
        ) : (
          <Text style={s.body}>
            {referenceKm === null
              ? "Falta o primeiro tanque cheio confirmado para iniciar a medição."
              : a.cycles === 0
                ? "Medição iniciada aos " +
                  referenceKm +
                  " km. Complete o tanque de novo para ver o consumo."
                : "Confira a quilometragem e os litros do período."}{" "}
            Registre todos os abastecimentos entre tanques cheios.
          </Text>
        )}
        {rate("consumptionMilli", "Consumo médio", "km/l")}
        {lastFuel && (
          <Text style={s.body}>
            Último abastecimento em {day(lastFuel.dateISO)} ·{" "}
            {money(lastFuel.amountCents)} por {decimal(lastFuel.litersMilli, 3)}{" "}
            L
          </Text>
        )}
        {rate("priceMilli", "Preço por litro no último abastecimento", "R$/l")}
      </View>
      <View style={s.card}>
        <Text style={s.title}>Próximas revisões</Text>
        {!a.services.length && (
          <Text style={s.body}>
            Registre um serviço com intervalo em km ou data para acompanhar a
            próxima revisão aqui.
          </Text>
        )}
        {a.services.map((x) => {
          const { left, due } = serviceStatus(
            x,
            a.latestKm ?? x.odometerKm,
            today(),
          );
          return (
            <View key={x.id} style={{ gap: 4 }}>
              <Text style={due ? s.notice : s.bold}>
                {x.name}
                {due ? " · Revisar agora" : ""}
              </Text>
              <Text style={s.body}>
                {day(x.dateISO)} · {money(x.amountCents)}
                {x.intervalKm
                  ? " a cada " + x.intervalKm + " km"
                  : " · Sem intervalo em km"}
              </Text>
              {left !== null && (
                <Text style={s.body}>
                  Próxima aos {x.odometerKm + x.intervalKm!} km ·{" "}
                  {left > 0
                    ? "faltam " + left + " km"
                    : left === 0
                      ? "no limite"
                      : -left + " km além do limite"}
                </Text>
              )}
              {x.dueDate && (
                <Text style={s.body}>Prazo · {day(x.dueDate)}</Text>
              )}
            </View>
          );
        })}
        <Text style={s.body}>
          A reserva soma o custo por km do último registro de cada serviço com
          intervalo informado. Use o mesmo nome ao repetir um serviço. Considere
          também gastos que ainda não registrou.
        </Text>
        {rate("reserveMilli", "Reserva estimada", "R$/km")}
      </View>
      {lastFuel && (
        <View style={s.card}>
          <Button
            label={
              copy ? "Fechar resumo" : "Preparar resumo dos abastecimentos"
            }
            press={() => showCopy(!copy)}
          />
          {copy && (
            <>
              <Text style={s.body}>
                Até 12 abastecimentos desta moto, do mais antigo ao mais
                recente. Confira antes de compartilhar. Toque e segure para
                selecionar e copiar.
              </Text>
              <Text selectable style={s.bold}>
                {fuelText(logs, v.id)}
              </Text>
            </>
          )}
        </View>
      )}
      {!!logs.length && <Text style={s.title}>Histórico · {logs.length}</Text>}
      {logs.slice(0, limit).map((x) => {
        const fill = fills.get(x.id);
        const interval = fill?.interval;
        return (
          <View key={x.id} style={s.card}>
            <Text style={s.bold}>
              {x.kind === "service"
                ? x.name
                : x.fullUnknown
                  ? "Tanque sem confirmação"
                  : x.full
                    ? "Tanque cheio"
                    : "Abastecimento parcial"}{" "}
              · {money(x.amountCents)}
            </Text>
            <Text style={s.body}>
              {day(x.dateISO)} · {x.odometerKm} km
              {x.kind === "fuel" && x.restart ? " · Reinício" : ""}
            </Text>
            {x.kind === "fuel" && fill && (
              <>
                <Text style={s.body}>
                  {x.fuelType ? x.fuelType + " · " : ""}
                  {decimal(x.litersMilli, 3)} L
                  {fill.priceMilli !== null
                    ? " · R$ " + decimal(fill.priceMilli, 3) + "/L"
                    : ""}
                </Text>
                {x.barsBefore !== undefined && (
                  <Text style={s.body}>
                    Antes de abastecer · {x.barsBefore}{" "}
                    {x.barsBefore === 1 ? "barra" : "barras"}
                  </Text>
                )}
                {fill.distanceKm !== null && (
                  <Text style={s.body}>
                    {fill.distanceKm} km desde o abastecimento anterior
                  </Text>
                )}
                {interval && interval.consumptionMilli !== null && (
                  <Text style={s.notice}>
                    Entre tanques cheios · {interval.km} km ÷{" "}
                    {decimal(interval.litersMilli, 3)} L ={" "}
                    {decimal(interval.consumptionMilli, 3)} km/L
                  </Text>
                )}
              </>
            )}
            <Button
              label="Conferir e editar"
              press={() => edit({ kind: x.kind, previous: x })}
            />
          </View>
        );
      })}
      {limit < logs.length && (
        <Button label="Mostrar mais" press={() => more(limit + 12)} />
      )}
    </>
  );
}

export default function VehicleDiary() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId: string }>();
  const router = useRouter(),
    db = useSQLiteContext();
  const [data, setData] = useState<Data | null>(null);
  const [form, edit] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const reload = useCallback(async () => {
    try {
      const vehicle = (await readShiftData(db)).vehicles.find(
        (v) => v.id === vehicleId,
      );
      if (!vehicle) throw Error("Veículo indisponível.");
      const logs = (await readVehicleLogs(db))
        .filter((x) => x.vehicleId === vehicleId)
        .sort(
          (a, b) =>
            b.dateISO.localeCompare(a.dateISO) || b.odometerKm - a.odometerKm,
        );
      setData({ vehicle, logs });
    } catch (e) {
      setData(null);
      warn(e);
    }
  }, [db, vehicleId]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  const back = useCallback(() => {
    if (lock.current) return true;
    if (!form) return false;
    Alert.alert(
      "Sair sem salvar?",
      "As alterações deste registro serão perdidas.",
      [
        { text: "Continuar editando" },
        { text: "Descartar", style: "destructive", onPress: () => edit(null) },
      ],
    );
    return true;
  }, [form]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", back);
      return () => sub.remove();
    }, [back]),
  );
  async function write(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
      edit(null);
      await reload();
    } catch (e) {
      warn(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, paddingHorizontal: 16 }}>
      <View style={[s.row, { alignItems: "center", marginVertical: 10 }]}>
        <Button
          label="‹ Voltar"
          press={() => {
            if (back()) return;
            if (router.canGoBack()) router.back();
            else router.replace("/shifts");
          }}
        />
        <Text accessibilityRole="header" style={s.title}>
          {busy ? "Salvando…" : "Diário da moto"}
        </Text>
      </View>
      <KeyboardAwareScrollView
        key={form ? "form" : "home"}
        enableOnAndroid
        extraScrollHeight={28}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 14, paddingBottom: 56 }}
      >
        {!data ? (
          <Button label="Carregar diário" press={reload} />
        ) : form ? (
          <RecordForm
            form={form}
            data={data}
            save={(log) => write(() => saveVehicleLog(db, log, form.previous))}
            remove={(log) => write(() => deleteVehicleLog(db, log))}
          />
        ) : (
          <Overview
            data={data}
            edit={edit}
            apply={(v) => write(() => saveVehicle(db, v))}
          />
        )}
      </KeyboardAwareScrollView>
      {busy && <View style={StyleSheet.absoluteFill} />}
    </SafeAreaView>
  );
}
