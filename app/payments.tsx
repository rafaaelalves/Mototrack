import { loadPayments, setPayment } from "@/src/db/payments";
import {
  type Payment,
  type PaymentData,
  type Receipt,
} from "@/src/domain/payments";
import type { WorkShift } from "@/src/domain/shifts";
import { decimal, units } from "@/src/ui/shifts/fields";
import {
  type Href,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaView } from "react-native-safe-area-context";

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const money = (value: number) => currency.format(value / 100);
const date = (iso: string) => iso.split("-").reverse().join("/");
function shiftName(shift: WorkShift) {
  const time = new Date(shift.startAt).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return [
    shift.platform || shift.vehicle.name,
    shift.station,
    date(shift.localDate),
    time,
  ]
    .filter(Boolean)
    .join(" · ");
}
function receiptName(receipt: Receipt) {
  return [
    receipt.title || "Entrega",
    date(receipt.dateISO),
    "#" + receipt.id,
  ].join(" · ");
}

type Pair = {
  shift: WorkShift;
  receipt: Receipt;
  payment: Payment;
  due: number;
  available: number;
};
function options(data: PaymentData, shiftId?: string, transactionId?: string) {
  const shifts = new Map(
    data.shifts
      .filter((x) => x.endAt !== null && x.grossCents !== null)
      .map((x) => [x.id, x]),
  );
  const receipts = new Map(data.receipts.map((x) => [x.id, x]));
  const shift = shifts.get(shiftId ?? "");
  const receipt = receipts.get(Number(transactionId));
  if (
    (shiftId === undefined) === (transactionId === undefined) ||
    (!shift && !receipt)
  )
    return null;
  const paid = new Map<string, number>(),
    used = new Map<number, number>();
  const linked: Pair[] = [],
    choices: Pair[] = [];
  const allocations = new Map<string | number, Payment>();
  for (const p of data.payments) {
    paid.set(p.shiftId, (paid.get(p.shiftId) ?? 0) + p.amountCents);
    used.set(p.transactionId, (used.get(p.transactionId) ?? 0) + p.amountCents);
    if (shift && p.shiftId === shift.id) allocations.set(p.transactionId, p);
    if (receipt && p.transactionId === receipt.id)
      allocations.set(p.shiftId, p);
  }
  const due = (s: WorkShift) => s.grossCents! - (paid.get(s.id) ?? 0);
  const available = (r: Receipt) => r.amountCents - (used.get(r.id) ?? 0);
  const remaining = shift ? due(shift) : available(receipt!);
  function add(s: WorkShift, r: Receipt) {
    const existing = allocations.get(shift ? r.id : s.id);
    if (!existing && (!remaining || !available(r) || !due(s))) return;
    const payment = existing ?? {
      shiftId: s.id,
      transactionId: r.id,
      amountCents: 0,
    };
    (existing ? linked : choices).push({
      shift: s,
      receipt: r,
      payment,
      due: due(s),
      available: available(r),
    });
  }
  if (shift) for (const r of receipts.values()) add(shift, r);
  else for (const s of shifts.values()) add(s, receipt!);
  return {
    shift,
    receipt,
    linked,
    choices,
    remaining,
    total: shift ? shift.grossCents! : receipt!.amountCents,
  };
}

function Action({
  label,
  press,
  primary = false,
  disabled = false,
}: {
  label: string;
  press: () => void;
  primary?: boolean;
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
        (pressed || disabled) && { opacity: 0.5 },
      ]}
    >
      <Text
        style={[
          s.highlight,
          { textAlign: "center" },
          primary && { color: "#151526" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Editor({
  pair,
  busy,
  close,
  save,
}: {
  pair: Pair;
  busy: boolean;
  close: () => void;
  save: (payment: Payment, previous: number) => void;
}) {
  const { payment, shift, receipt } = pair;
  const previous = payment.amountCents;
  const max = previous + Math.min(pair.due, pair.available);
  const [value, setValue] = useState(decimal(previous || max, 2));
  let cents = 0;
  try {
    cents = units(value, 2, "Valor", Number.MAX_SAFE_INTEGER) ?? 0;
  } catch {
    /* Show feedback while typing. */
  }
  const valid = cents > 0 && cents <= max;
  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#05051be6" }}>
        <KeyboardAwareScrollView
          enableOnAndroid
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            padding: 16,
          }}
        >
          <View style={s.card}>
            <Text style={s.title}>
              {previous ? "Editar vínculo" : "Vincular repasse"}
            </Text>
            <Text style={s.body}>Turno · {shiftName(shift)}</Text>
            <Text style={s.body}>Entrada · {receiptName(receipt)}</Text>
            <Text style={s.bold}>Quanto desta entrada vai para o turno?</Text>
            <TextInput
              accessibilityLabel="Valor do repasse em reais"
              keyboardType="decimal-pad"
              value={value}
              onChangeText={setValue}
              selectTextOnFocus
              editable={!busy}
              style={s.input}
            />
            <Text style={s.body}>
              Até {money(max)}. Você pode usar só uma parte.
            </Text>
            {valid ? (
              <Text style={s.highlight}>
                Falta receber no turno · {money(pair.due + previous - cents)}
                {"\n"}Livre na entrada ·{" "}
                {money(pair.available + previous - cents)}
              </Text>
            ) : (
              <Text style={s.highlight}>
                Informe um valor positivo até o limite, com até duas casas
                decimais.
              </Text>
            )}
            <Text style={s.body}>O valor no caixa continua o mesmo.</Text>
            <Action
              primary
              label={previous ? "Salvar alteração" : "Confirmar vínculo"}
              disabled={busy || !valid || cents === previous}
              press={() => save({ ...payment, amountCents: cents }, previous)}
            />
            <Action label="Cancelar" disabled={busy} press={close} />
            {previous > 0 && (
              <Action
                label="Desvincular"
                disabled={busy}
                press={() =>
                  Alert.alert(
                    "Desvincular " + money(previous) + "?",
                    "O valor volta a ficar pendente no turno. A entrada continua no caixa.",
                    [
                      { text: "Cancelar", style: "cancel" },
                      {
                        text: "Desvincular",
                        style: "destructive",
                        onPress: () =>
                          save({ ...payment, amountCents: 0 }, previous),
                      },
                    ],
                  )
                }
              />
            )}
          </View>
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export default function Payments() {
  const router = useRouter(),
    db = useSQLiteContext();
  const { shiftId, transactionId } = useLocalSearchParams<{
    shiftId?: string;
    transactionId?: string;
  }>();
  const [data, setData] = useState<PaymentData | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [pair, setPair] = useState<Pair | null>(null);
  const [busy, setBusy] = useState(false);
  const navigating = useRef(false);
  function openForm(href: Href) {
    if (navigating.current) return;
    navigating.current = true;
    router.push(href);
  }
  const lock = useRef(false),
    request = useRef(0);
  const reload = useCallback(async () => {
    const token = ++request.current;
    setError(false);
    try {
      const result = await loadPayments(db);
      if (request.current === token) setData(result);
    } catch {
      if (request.current === token) {
        setError(true);
        setData(null);
      }
    }
  }, [db]);
  useFocusEffect(
    useCallback(() => {
      navigating.current = false;
      setPair(null);
      setData(null);
      void reload();
      return () => {
        request.current++;
      };
    }, [reload]),
  );
  async function save(payment: Payment, previous: number) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await setPayment(db, payment, previous);
      setQuery("");
    } catch {
      Alert.alert(
        "Não foi possível salvar",
        "Confira os valores atualizados e tente novamente.",
      );
    } finally {
      await reload();
      setPair(null);
      setBusy(false);
      lock.current = false;
    }
  }
  const info = useMemo(
    () => data && options(data, shiftId, transactionId),
    [data, shiftId, transactionId],
  );
  const name = (p: Pair) =>
    shiftId ? receiptName(p.receipt) : shiftName(p.shift);
  const total = (p: Pair) =>
    shiftId ? p.receipt.amountCents : p.shift.grossCents!;
  const search = query.toLowerCase().trim();
  const matches = !search
    ? info?.choices
    : info?.choices.filter((p) =>
        [name(p), money(total(p)), money(shiftId ? p.available : p.due)]
          .join(" ")
          .toLowerCase()
          .includes(search),
      );
  return (
    <SafeAreaView style={{ flex: 1, paddingHorizontal: 16 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          paddingVertical: 8,
        }}
      >
        <Action
          label="Voltar"
          press={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
        />
        <Text style={s.title}>Repasses</Text>
      </View>
      {!info ? (
        <View style={s.card}>
          <Text style={s.body}>
            {error
              ? "Não foi possível carregar os repasses."
              : !data
                ? "Carregando…"
                : shiftId
                  ? "Turno indisponível. Encerre o turno e informe o ganho bruto."
                  : "Escolha uma entrada ativa de entregas."}
          </Text>
          {error && <Action label="Tentar novamente" press={reload} />}
        </View>
      ) : (
        <FlatList
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 12, paddingBottom: 32 }}
          data={matches}
          keyExtractor={(p) => String(shiftId ? p.receipt.id : p.shift.id)}
          ListHeaderComponent={
            <View style={{ gap: 12 }}>
              <View style={s.card}>
                <Text style={s.title}>
                  {info.shift
                    ? shiftName(info.shift)
                    : receiptName(info.receipt!)}
                </Text>
                <Text style={s.body}>
                  {info.shift ? "Ganho bruto" : "Entrada no caixa"} ·{" "}
                  {money(info.total)}
                </Text>
                <Text style={s.bold}>
                  {info.shift ? "Recebido" : "Vinculado a turnos"} ·{" "}
                  {money(info.total - info.remaining)}
                </Text>
                <Text style={s.highlight}>
                  {info.shift ? "Falta receber" : "Disponível para vincular"}
                </Text>
                <Text style={s.total}>{money(info.remaining)}</Text>
              </View>
              {info.linked.length > 0 && (
                <Text style={s.title}>Vínculos ({info.linked.length})</Text>
              )}
              {info.linked.map((p) => (
                <View style={s.card} key={shiftId ? p.receipt.id : p.shift.id}>
                  <Text style={s.bold}>{name(p)}</Text>
                  <Text style={s.body}>
                    {money(p.payment.amountCents)} de {money(total(p))} ·{" "}
                    {shiftId ? "Livre na entrada" : "Falta receber"}{" "}
                    {money(shiftId ? p.available : p.due)}
                  </Text>
                  <Action
                    label="Editar ou desvincular"
                    press={() => setPair(p)}
                  />
                </View>
              ))}
              {info.remaining > 0 && (
                <>
                  <Text style={s.title}>
                    {info.shift
                      ? "Usar entrada existente"
                      : "Vincular a um turno"}
                  </Text>
                  <Text style={s.body}>
                    {info.shift
                      ? "Escolha uma entrada de entregas já lançada ou aprovada no extrato. Vincular não cria outra entrada."
                      : "Escolha um turno encerrado com ganho bruto informado. Você pode dividir esta entrada entre vários turnos. Se ainda estiver trabalhando, encerre primeiro em Turnos."}
                  </Text>
                  {info.shift ? (
                    <>
                      <Text style={s.body}>
                        Só crie uma entrada se o valor ainda não estiver no
                        caixa.
                      </Text>
                      <Action
                        label="Criar entrada e vincular"
                        press={() =>
                          openForm({
                            pathname: "/newEntry",
                            params: {
                              shiftId: info.shift!.id,
                              amountCents: String(info.remaining),
                              title: info.shift!.platform || "Entrega",
                            },
                          })
                        }
                      />
                    </>
                  ) : (
                    <Action
                      label="Registrar novo turno"
                      press={() =>
                        openForm({
                          pathname: "/shifts",
                          params: { transactionId: String(info.receipt!.id) },
                        })
                      }
                    />
                  )}
                  {info.choices.length > 0 && (
                    <TextInput
                      accessibilityLabel="Buscar por nome, data ou valor"
                      placeholder="Nome, data ou valor · todos os meses"
                      placeholderTextColor="#aaaabd"
                      value={query}
                      onChangeText={setQuery}
                      style={s.input}
                    />
                  )}
                </>
              )}
            </View>
          }
          renderItem={({ item: p }) => (
            <View style={s.card}>
              <Text style={s.bold}>{name(p)}</Text>
              <Text style={s.body}>
                {shiftId ? "Entrada" : "Ganho bruto"} · {money(total(p))}
              </Text>
              <Action
                primary
                label={
                  shiftId
                    ? "Usar entrada · " + money(p.available) + " livres"
                    : "Escolher turno · faltam " + money(p.due)
                }
                press={() => setPair(p)}
              />
            </View>
          )}
          ListEmptyComponent={
            info.remaining > 0 ? (
              <Text style={s.body}>
                {search
                  ? "Nenhum resultado para a busca."
                  : info.shift
                    ? "Nenhuma entrada disponível."
                    : "Nenhum turno pendente disponível."}
              </Text>
            ) : null
          }
        />
      )}
      {pair && (
        <Editor
          pair={pair}
          busy={busy}
          close={() => {
            if (!lock.current) setPair(null);
          }}
          save={save}
        />
      )}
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
  highlight: { color: "#FFB35A", fontWeight: "700", fontSize: 14 },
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
