import {
  loadShifts,
  saveVehicle,
  saveShift,
  deleteShift,
} from "@/src/db/shifts";
import {
  calculateShift,
  needsReview,
  type WorkShift,
  type Vehicle,
} from "@/src/domain/shifts";
import { decimal, localDay, units } from "@/src/ui/shifts/fields";
import { Costs } from "@/src/ui/shifts/Costs";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  Keyboard,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";

type Data = Awaited<ReturnType<typeof loadShifts>>;
type Page =
  | { kind: "home" }
  | { kind: "vehicle"; vehicle: Vehicle }
  | { kind: "shift"; shift: WorkShift; existing: boolean };
const money = (c: number | null) =>
  c === null
    ? "—"
    : (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const id = () =>
  Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
const day = (iso: string) => iso.split("-").reverse().join("/");
const time = (ms: number) =>
  new Date(ms).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
function fresh(vehicle: Vehicle, running: boolean): WorkShift {
  const now = running ? Date.now() : Math.floor(Date.now() / 60000) * 60000;
  return {
    id: id(),
    vehicle,
    startAt: now,
    endAt: running ? null : now,
    localDate: localDay(new Date(now)),
    distanceMeters: null,
    grossCents: null,
    platform: "",
    station: "",
    deliveries: null,
    costs: [],
    confirmed: false,
    revision: 1,
  };
}
function Button({
  label,
  press,
  primary = false,
  danger = false,
  disabled = false,
}: {
  label: string;
  press: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        s.button,
        primary && s.primary,
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      <Text
        style={[
          s.bold,
          {
            textAlign: "center",
            color: primary ? "#151526" : danger ? "#ff9999" : "#ffca8b",
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
function Field({
  label,
  value,
  set,
  text = false,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  text?: boolean;
}) {
  return (
    <View style={{ gap: 5 }}>
      <Text style={s.body}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={set}
        maxLength={text ? 120 : 24}
        keyboardType={text ? "default" : "decimal-pad"}
        style={s.input}
      />
    </View>
  );
}
function rates(v: Vehicle) {
  return {
    consumption: decimal(v.consumptionMilli, 3),
    price: decimal(v.priceMilli, 3),
    reserve: decimal(v.reserveMilli, 3),
  };
}
type Inputs = ReturnType<typeof rates>;
function withRates(v: Vehicle, r: Inputs) {
  const consumptionMilli = units(r.consumption, 3, "Consumo"),
    priceMilli = units(r.price, 3, "Preço"),
    reserveMilli = units(r.reserve, 3, "Valor da reserva");
  if (consumptionMilli === 0 || priceMilli === 0)
    throw Error(
      "Consumo e preço precisam ser positivos. Deixe em branco se ainda não souber.",
    );
  return { ...v, consumptionMilli, priceMilli, reserveMilli };
}
function RatesForm({
  value,
  set,
}: {
  value: Inputs;
  set: (v: Inputs) => void;
}) {
  return (
    <>
      <Field
        label="Consumo médio (km/l)"
        value={value.consumption}
        set={(consumption) => set({ ...value, consumption })}
      />
      <Field
        label="Preço do combustível (R$/l)"
        value={value.price}
        set={(price) => set({ ...value, price })}
      />
      <Field
        label="Reserva para manutenção e desgaste (R$/km)"
        value={value.reserve}
        set={(reserve) => set({ ...value, reserve })}
      />
      <Text style={s.body}>
        Dividimos os km pelo consumo e multiplicamos pelo preço. A reserva é uma
        previsão por km. Digite 0 para ficar sem reserva ou deixe em branco se
        ainda não souber.
      </Text>
    </>
  );
}
function Profile({
  vehicle,
  save,
}: {
  vehicle: Vehicle;
  save: (v: Vehicle) => void;
}) {
  const [name, setName] = useState(vehicle.name),
    [r, set] = useState(rates(vehicle));
  return (
    <View style={s.card}>
      <Text style={s.title}>Perfil do veículo</Text>
      <Text style={s.body}>
        Você pode completar os valores depois. O perfil atualizado vale para
        novos turnos.
      </Text>
      <Field label="Nome do veículo" value={name} set={setName} text />
      <RatesForm value={r} set={set} />
      <Button
        primary
        label="Salvar veículo"
        press={() => {
          if (!name.trim()) return Alert.alert("Dê um nome ao veículo");
          try {
            save(withRates({ ...vehicle, name: name.trim() }, r));
          } catch (e) {
            warn(e);
          }
        }}
      />
    </View>
  );
}
function warn(e: unknown) {
  Alert.alert(
    "Confira os dados",
    e instanceof Error
      ? e.message
      : "Não foi possível concluir. Tente novamente.",
  );
}
function Moment({
  label,
  value,
  set,
}: {
  label: string;
  value: number;
  set: (v: number) => void;
}) {
  const [mode, pick] = useState<"date" | "time" | null>(null);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.bold}>{label}</Text>
      <View style={s.row}>
        <Button
          label={day(localDay(new Date(value)))}
          press={() => pick("date")}
        />
        <Button label={time(value)} press={() => pick("time")} />
        <Button label="Agora" press={() => set(Date.now())} />
      </View>
      {mode && (
        <DateTimePicker
          mode={mode}
          is24Hour
          value={new Date(value)}
          onChange={(event, d) => {
            if (Platform.OS !== "ios") pick(null);
            if (event.type === "set" && d) {
              const next = new Date(value);
              if (mode === "date")
                next.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
              else next.setHours(d.getHours(), d.getMinutes(), 0, 0);
              set(next.getTime());
            }
          }}
        />
      )}
    </View>
  );
}
function Summary({
  shift,
  previous,
}: {
  shift: WorkShift;
  previous?: WorkShift;
}) {
  const m = calculateShift(shift),
    old = previous ? calculateShift(previous).margin : null;
  const minutes = shift.endAt
    ? Math.floor((shift.endAt - shift.startAt) / 60000)
    : null;
  return (
    <View style={s.card}>
      <Text style={s.title}>
        {m.margin === null ? "Estimativa incompleta" : "Margem estimada"}
      </Text>
      {previous && <Text style={s.body}>Margem anterior · {money(old)}</Text>}
      {m.margin !== null && (
        <Text style={[s.total, m.margin < 0 && { color: "#ff9999" }]}>
          {money(m.margin)}
        </Text>
      )}
      {old !== null && m.margin !== null && (
        <Text style={s.bold}>Diferença · {money(m.margin - old)}</Text>
      )}
      <Text style={s.body}>
        Após combustível, reserva e gastos do turno. Aluguel fixo,
        financiamento, seguro, impostos e outros custos fixos ficam fora.
      </Text>
      {m.missing.length > 0 && (
        <Text style={s.notice}>
          Falta preencher ou confirmar · {m.missing.join(", ")}
        </Text>
      )}
      {minutes !== null && (
        <Text style={s.bold}>
          {Math.floor(minutes / 60)} h {minutes % 60} min com espera ·{" "}
          {shift.distanceMeters === null
            ? "km pendentes"
            : decimal(shift.distanceMeters, 3) + " km"}
        </Text>
      )}
      {(
        [
          ["Ganho bruto", shift.grossCents],
          ["− Combustível estimado", m.fuel],
          [
            shift.vehicle.reserveMilli === 0
              ? "Sem reserva"
              : "− Reserva estimada",
            m.reserve,
          ],
          ["− Gastos informados", m.direct],
          ["Margem por hora", m.perHour],
          ["Margem por km", m.perKm],
        ] as const
      ).map(([label, v]) => (
        <View key={label} style={[s.row, { justifyContent: "space-between" }]}>
          <Text style={s.body}>{label}</Text>
          <Text style={s.bold}>{money(v)}</Text>
        </View>
      ))}
      {shift.distanceMeters === 0 && (
        <Text style={s.body}>Sem margem por km para distância zero.</Text>
      )}
    </View>
  );
}
type Section = "top" | "work" | "rates" | "costs";
function firstGap(x: WorkShift): Section {
  if (x.distanceMeters === null) return "work";
  if (x.distanceMeters > 0 && Object.values(rates(x.vehicle)).includes(""))
    return "rates";
  if (x.grossCents === null) return "work";
  if (!x.confirmed) return "costs";
  return "top";
}
function Editor({
  scroll,
  shift,
  existing,
  data,
  save,
  remove,
}: {
  shift: WorkShift;
  existing: boolean;
  data: Data;
  save: (v: WorkShift) => void;
  scroll: (y: number) => void;
  remove: () => void;
}) {
  const [v, change] = useState(shift),
    [r, set] = useState(rates(shift.vehicle)),
    [km, setKm] = useState(decimal(shift.distanceMeters, 3)),
    [gross, setGross] = useState(decimal(shift.grossCents, 2)),
    [count, setCount] = useState(decimal(shift.deliveries, 0)),
    [editing, setEditing] = useState(false);
  const [showHistory, toggleHistory] = useState(false);
  const [proposal, preview] = useState<WorkShift | null>(null);
  const destination = useRef<Section | null>(null);
  function jump(section: Section) {
    return ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      if (destination.current !== section) return;
      destination.current = null;
      const y = layout.y;
      requestAnimationFrame(() => scroll(y));
    };
  }
  const busyLinks = new Set(
    data.shifts
      .filter((x) => x.id !== shift.id)
      .flatMap((x) => x.costs.map((c) => c.transactionId)),
  );
  const current = data.vehicles.find((x) => x.id === v.vehicle.id);
  function review() {
    Keyboard.dismiss();
    try {
      if (v.endAt !== null && v.endAt <= v.startAt)
        throw Error(
          "O fim deve ser posterior ao início. Se virou a noite, ajuste a data final.",
        );
      if (needsReview(v, data.expenses))
        throw Error("Revise os gastos alterados antes de continuar.");
      const next = {
        ...v,
        vehicle: withRates(v.vehicle, r),
        distanceMeters: units(km, 3, "Total de km"),
        grossCents: units(gross, 2, "Ganho", 1e12),
        deliveries: units(count, 0, "Total de entregas", 1e6),
        station: v.station.trim(),
        platform: v.platform.trim(),
      };
      calculateShift(next);
      scroll(0);
      preview(next);
    } catch (e) {
      warn(e);
    }
  }
  if (proposal)
    return (
      <>
        <Summary shift={proposal} previous={existing ? shift : undefined} />
        <Button
          primary
          label={
            proposal.endAt === null
              ? "Salvar em andamento"
              : existing && shift.endAt !== null
                ? "Confirmar correção"
                : "Confirmar fechamento"
          }
          press={() => save(proposal)}
        />
        <Button
          label={
            calculateShift(proposal).missing.length
              ? "Completar · " + calculateShift(proposal).missing[0]
              : "Voltar e editar"
          }
          press={() => {
            destination.current = firstGap(proposal);
            preview(null);
          }}
        />
      </>
    );
  return (
    <>
      <View onLayout={jump("top")} style={s.card}>
        <Text style={s.title}>
          {v.vehicle.name} · {v.endAt === null ? "Em andamento" : "Fechamento"}
        </Text>
        {existing && needsReview(shift, data.expenses) && (
          <Text style={s.notice}>
            Revisar gasto · O cálculo salvo permanece até você confirmar a
            correção.
          </Text>
        )}
        {existing && (
          <Button
            label={
              showHistory
                ? "Ocultar versões"
                : "Ver cálculo salvo e versões anteriores"
            }
            press={() => toggleHistory(!showHistory)}
          />
        )}
        {showHistory &&
          [
            shift,
            ...data.revisions
              .filter((x) => x.id === shift.id)
              .sort((a, b) => b.revision - a.revision),
          ].map((x) => (
            <View key={x.revision} style={{ gap: 8 }}>
              <Text style={s.notice}>
                Versão {x.revision} · {day(x.localDate)} · {x.vehicle.name}
              </Text>
              <Text style={s.body}>
                {decimal(x.vehicle.consumptionMilli, 3) || "—"} km/l · R${" "}
                {decimal(x.vehicle.priceMilli, 3) || "—"}/l · R${" "}
                {decimal(x.vehicle.reserveMilli, 3) || "—"}/km
              </Text>
              {x.costs.map((c, i) => (
                <Text key={i} style={s.body}>
                  {c.label} · {money(c.amountCents)} ·{" "}
                  {c.transactionId === null ? "Só no turno" : "Extrato"}
                </Text>
              ))}
              <Summary shift={x} />
            </View>
          ))}
        <Moment
          label="Início"
          value={v.startAt}
          set={(startAt) =>
            change({ ...v, startAt, localDate: localDay(new Date(startAt)) })
          }
        />
        {v.endAt === null ? (
          <Button
            primary
            label="Encerrar agora"
            press={() => change({ ...v, endAt: Date.now() })}
          />
        ) : (
          <>
            <Moment
              label="Fim"
              value={v.endAt}
              set={(endAt) => change({ ...v, endAt })}
            />
            {shift.endAt === null && (
              <Button
                label="Manter em andamento"
                press={() => change({ ...v, endAt: null })}
              />
            )}
          </>
        )}
      </View>
      <View onLayout={jump("work")} style={s.card}>
        <Field label="Distância de trabalho (km)" value={km} set={setKm} />
        <Text style={s.body}>
          Inclua ida, volta e retorno vazio a trabalho. Exclua trajetos pessoais
          e de outro emprego.
        </Text>
        <Field label="Ganho bruto (R$)" value={gross} set={setGross} />
        <Text style={s.body}>
          Inclua garantia e adicionais uma vez. Exclua salário e avulsos. Use 0
          se não ganhou nada.
        </Text>
        <Field
          text
          label="Plataforma (opcional)"
          value={v.platform}
          set={(platform) => change({ ...v, platform })}
        />
        <Field
          text
          label="Estação (opcional)"
          value={v.station}
          set={(station) => change({ ...v, station })}
        />
        <Field label="Entregas (opcional)" value={count} set={setCount} />
      </View>
      <View onLayout={jump("rates")} style={s.card}>
        <Text style={s.title}>Taxas deste turno</Text>
        <Text style={s.body}>
          Confira os valores da data de início. Alterações aqui valem só para
          este turno.
        </Text>
        <View style={s.row}>
          {data.vehicles
            .filter((x) => x.id !== v.vehicle.id)
            .map((x) => (
              <Button
                key={x.id}
                label={"Trocar para " + x.name}
                press={() => {
                  change({ ...v, vehicle: x });
                  set(rates(x));
                }}
              />
            ))}
        </View>
        {current && (
          <Button
            label={"Usar perfil atual de " + current.name}
            press={() => {
              change({ ...v, vehicle: current });
              set(rates(current));
            }}
          />
        )}
        <RatesForm value={r} set={set} />
      </View>
      <View onLayout={jump("costs")} style={s.card}>
        <Costs
          costs={v.costs}
          onChange={(costs) =>
            change((prev) => ({ ...prev, costs, confirmed: false }))
          }
          expenses={data.expenses.filter((x) => !busyLinks.has(x.id))}
          confirmed={v.confirmed}
          onConfirm={(confirmed) => change((prev) => ({ ...prev, confirmed }))}
          onEditingChange={setEditing}
        />
      </View>
      <Text style={s.body}>
        Pode salvar com dados pendentes e completar depois. O extrato permanece
        igual.
      </Text>
      {editing && (
        <Text style={s.notice}>Conclua ou cancele o gasto aberto.</Text>
      )}
      <Button
        disabled={editing}
        primary
        label="Confirmar taxas e ver prévia"
        press={review}
      />
      {existing && (
        <Button
          danger
          label="Excluir turno"
          press={() =>
            Alert.alert(
              "Excluir turno e versões anteriores?",
              "Os gastos vinculados ficarão livres. Os lançamentos do extrato serão mantidos.",
              [
                { text: "Cancelar" },
                { text: "Excluir", style: "destructive", onPress: remove },
              ],
            )
          }
        />
      )}
    </>
  );
}
function Home({
  data,
  open,
  start,
}: {
  data: Data;
  open: (p: Page) => void;
  start: (v: WorkShift) => void;
}) {
  const active = data.shifts.find((x) => x.endAt === null);
  const [selectedId, select] = useState(data.vehicles[0]?.id);
  const selected =
    data.vehicles.find((x) => x.id === selectedId) ?? data.vehicles[0];
  const [limit, more] = useState(15);
  const edit = (shift: WorkShift) =>
    open({ kind: "shift", shift, existing: true });
  return (
    <>
      {active && (
        <View style={s.card}>
          <Text style={s.notice}>EM ANDAMENTO</Text>
          <Text style={s.title}>{active.vehicle.name}</Text>
          <Text style={s.body}>
            {day(active.localDate)} · desde {time(active.startAt)}
          </Text>
          <Button
            primary
            label="Continuar ou encerrar"
            press={() => edit(active)}
          />
        </View>
      )}
      <View style={s.card}>
        <Text style={s.title}>
          {selected ? "Registrar turno" : "Configure seu veículo"}
        </Text>
        {selected ? (
          <>
            <View style={s.row}>
              {data.vehicles.map((x) => (
                <Button
                  key={x.id}
                  label={(x.id === selected.id ? "✓ " : "") + x.name}
                  press={() => select(x.id)}
                />
              ))}
            </View>
            {!active && (
              <Button
                primary
                label="Começar agora"
                press={() => start(fresh(selected, true))}
              />
            )}
            <Button
              label="Registrar turno passado"
              press={() =>
                open({
                  kind: "shift",
                  shift: fresh(selected, false),
                  existing: false,
                })
              }
            />
            <Button
              label={"Editar " + selected.name}
              press={() => open({ kind: "vehicle", vehicle: selected })}
            />
          </>
        ) : (
          <Text style={s.body}>
            Informe o consumo, o preço do litro e quanto pretende reservar por
            km. Você pode começar só com um nome.
          </Text>
        )}
        <Button
          primary={!selected}
          label="Adicionar veículo"
          press={() =>
            open({
              kind: "vehicle",
              vehicle: {
                id: id(),
                name: "",
                consumptionMilli: null,
                priceMilli: null,
                reserveMilli: null,
              },
            })
          }
        />
      </View>
      <Text style={s.title}>Histórico</Text>
      {!data.shifts.some((x) => x.endAt !== null) && (
        <Text style={s.body}>Seus turnos encerrados aparecerão aqui.</Text>
      )}
      {data.shifts
        .filter((x) => x.endAt !== null)
        .sort((a, b) => b.startAt - a.startAt)
        .slice(0, limit)
        .map((x) => {
          const m = calculateShift(x);
          return (
            <View key={x.id} style={s.card}>
              <Text style={s.bold}>
                {day(x.localDate)} · {time(x.startAt)} — {time(x.endAt!)}
              </Text>
              <Text style={s.body}>
                {[x.vehicle.name, x.platform, "Versão " + x.revision]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              {needsReview(x, data.expenses) && (
                <Text style={s.notice}>
                  Revisar gasto · último cálculo salvo
                </Text>
              )}
              <Text style={s.title}>
                {m.margin === null
                  ? "Estimativa incompleta"
                  : money(m.margin) + " de margem estimada"}
              </Text>
              {m.missing.length > 0 && (
                <Text style={s.body}>{m.missing.join(" · ")}</Text>
              )}
              <Button label="Conferir e editar" press={() => edit(x)} />
            </View>
          );
        })}
      {data.shifts.length > limit + Number(!!active) && (
        <Button label="Mostrar mais turnos" press={() => more(limit + 15)} />
      )}
    </>
  );
}
export default function Shifts() {
  const scrollRef = useRef<KeyboardAwareScrollView>(null);
  const router = useRouter(),
    db = useSQLiteContext();
  const [data, setData] = useState<Data | null>(null),
    [page, open] = useState<Page>({ kind: "home" }),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const reload = useCallback(async () => {
    try {
      setData(await loadShifts(db));
    } catch (e) {
      setData(null);
      warn(e);
    }
  }, [db]);
  useEffect(() => {
    void reload();
  }, [reload]);
  async function write(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await action();
      open({ kind: "home" });
      await reload();
    } catch (e) {
      warn(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const back = useCallback(() => {
    if (lock.current) return true;
    if (page.kind === "home") return false;
    Alert.alert(
      "Sair sem salvar?",
      "As alterações desta tela serão perdidas.",
      [
        { text: "Continuar editando" },
        {
          text: "Descartar",
          style: "destructive",
          onPress: () => open({ kind: "home" }),
        },
      ],
    );
    return true;
  }, [page.kind]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", back);
    return () => sub.remove();
  }, [back]);
  return (
    <SafeAreaView style={{ flex: 1, paddingHorizontal: 16 }}>
      <View style={[s.row, { alignItems: "center", marginVertical: 10 }]}>
        <Button
          label="‹ Voltar"
          press={() => {
            if (back()) return;
            if (router.canGoBack()) router.back();
            else router.replace("/");
          }}
        />
        <Text accessibilityRole="header" style={s.title}>
          {busy
            ? "Salvando…"
            : page.kind === "home"
              ? "Turnos"
              : page.kind === "vehicle"
                ? "Veículo"
                : "Turno"}
        </Text>
      </View>
      <KeyboardAwareScrollView
        ref={scrollRef}
        enableResetScrollToCoords={false}
        key={page.kind}
        enableOnAndroid
        extraScrollHeight={24}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 14, paddingBottom: 56 }}
      >
        {!data ? (
          <Button label="Carregar turnos" press={reload} />
        ) : page.kind === "home" ? (
          <Home
            data={data}
            open={open}
            start={(x) => write(() => saveShift(db, x, "create"))}
          />
        ) : page.kind === "vehicle" ? (
          <Profile
            vehicle={page.vehicle}
            save={(v) => write(() => saveVehicle(db, v))}
          />
        ) : (
          <Editor
            {...page}
            scroll={(y) => scrollRef.current?.scrollToPosition(0, y, false)}
            data={data}
            save={(x) =>
              write(() => saveShift(db, x, page.existing ? "edit" : "create"))
            }
            remove={() => write(() => deleteShift(db, page.shift))}
          />
        )}
      </KeyboardAwareScrollView>
      {busy && <View style={StyleSheet.absoluteFill} />}
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  card: {
    padding: 16,
    gap: 10,
    backgroundColor: "rgba(18,18,40,0.93)",
    borderWidth: 1,
    borderColor: "#38384f",
    borderRadius: 20,
  },
  title: { color: "white", fontSize: 19, fontWeight: "800" },
  total: { color: "#70edbd", fontSize: 30, fontWeight: "800" },
  body: { color: "#c5c6d9", fontSize: 14, lineHeight: 20 },
  bold: { color: "white", fontWeight: "700", fontSize: 15 },
  notice: { color: "#FFB35A", fontWeight: "700", fontSize: 14 },
  input: {
    borderRadius: 12,
    color: "white",
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#59596c",
    backgroundColor: "#0e0e20",
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: {
    borderWidth: 1,
    borderColor: "#695243",
    borderRadius: 14,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
    backgroundColor: "#282230",
    maxWidth: "100%",
  },
  primary: { backgroundColor: "#FFB35A", borderColor: "#FFB35A" },
});
