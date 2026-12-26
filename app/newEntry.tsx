import { useDashboard } from "@/src/ui/dashboard/Preferences";
import { EntryShift } from "@/src/ui/shifts/EntryShift";
import { units } from "@/src/ui/shifts/fields";
import { createPaidEntry, type PaymentTarget } from "@/src/db/payments";
import { visibleTransactionNotes } from "@/src/db/bankProvenance";
import {
  getTransactionById,
  insertTransaction,
  updateTransaction,
} from "@/src/db/transactions";
import {
  suggestTransactionTitlesCore,
  type TitleSuggestion,
} from "@/src/db/titleSuggestions";
import {
  ExpenseCategoryOptions,
  IncomeCategoryOptions,
  type ExpenseCategory,
  type IncomeCategory,
} from "@/src/domain/categories";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Converte uma data do formato dd/mm/aaaa para yyyy-mm-dd
function toISODate(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function fromISODate(iso: string) {
  const [yyyy, mm, dd] = iso.split("-").map(Number);
  return new Date(yyyy, (mm ?? 1) - 1, dd ?? 1);
}

function parseMoneyToCents(text: string) {
  const raw = text.trim();
  if (!raw) return 0;

  // mantém só dígitos e separadores
  const s = raw.replace(/[^\d.,]/g, "");

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  const hasSep = lastComma !== -1 || lastDot !== -1;

  // considera o ÚLTIMO separador como decimal; o resto vira milhar e é removido
  if (hasSep) {
    const decimalSep = lastComma > lastDot ? "," : ".";
    const idx = s.lastIndexOf(decimalSep);

    const intPart = s.slice(0, idx).replace(/[.,]/g, "");
    const fracPart = s.slice(idx + 1).replace(/[.,]/g, "");

    const normalized = `${intPart}.${fracPart}`;
    const n = Number(normalized);
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  }

  // sem separador, é inteiro
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export default function NewEntry() {
  const router = useRouter();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();

  // animação de entrada do card
  const [slideY] = useState(() => new Animated.Value(60));
  const [fade] = useState(() => new Animated.Value(0));

  const params = useLocalSearchParams<{
    kind?: string;
    id?: string;
    shiftId?: string;
    amountCents?: string;
    title?: string;
  }>();
  const { prefs } = useDashboard();
  const personal = prefs.mode === "personal";
  const editingId = params.id ? Number(params.id) : null;
  const isEditing = Number.isFinite(editingId) && editingId !== null;

  const shiftId = !isEditing ? params.shiftId : undefined;
  const scroll = useRef<KeyboardAwareScrollView>(null);
  const offset = useRef(0);
  const saving = useRef(false);
  const [nextStep, setNextStep] = useState<"none" | "link" | "create">("none");
  const [linked, setLinked] = useState(false);
  const [type, setType] = useState<"income" | "expense">(
    !isEditing && !shiftId && params.kind === "expense" ? "expense" : "income",
  );
  const [amount, setAmount] = useState(
    shiftId && Number.isSafeInteger(Number(params.amountCents))
      ? (Number(params.amountCents) / 100).toFixed(2).replace(".", ",")
      : "",
  );
  const [title, setTitle] = useState(
    shiftId ? params.title || "Repasse de entregas" : "",
  );
  const [titleSuggestions, setTitleSuggestions] = useState<TitleSuggestion[]>(
    [],
  );
  const [suggestionChosen, setSuggestionChosen] = useState(false);
  const [notes, setNotes] = useState("");
  const [incomeCategory, setIncomeCategory] = useState<IncomeCategory | null>(
    shiftId ? "delivery" : null,
  );

  const [expenseCategory, setExpenseCategory] =
    useState<ExpenseCategory | null>(null);
  const [hadDistance, setHadDistance] = useState(false);
  const [km, setKm] = useState(""); // string porque vem do TextInput

  const [selectedDate, setSelectedDate] = useState(new Date()); // Data atual
  const [showPicker, setShowPicker] = useState(false);
  const dateISO = toISODate(selectedDate);

  const cents =
    (shiftId ||
      (type === "income" &&
        incomeCategory === "delivery" &&
        nextStep !== "none")) &&
    !/^(?:\d+|\d*[.,]\d{1,2})$/.test(amount.trim())
      ? 0
      : parseMoneyToCents(amount);
  const canSave =
    title.trim().length > 0 &&
    Number.isSafeInteger(cents) &&
    cents > 0 &&
    (type === "expense" || incomeCategory !== null);

  function onChangeDate(event: DateTimePickerEvent, date?: Date) {
    setShowPicker(false);
    if (date) setSelectedDate(date);
  }

  function kmToMeters(text: string) {
    //aceita "12,5" ou "12.5"
    const cleaned = text.trim().replace(",", ".");
    if (!cleaned) return null;
    const n = Number(cleaned);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.round(n * 1000);
  }

  useEffect(() => {
    if (!isEditing) return;

    (async () => {
      const tx = await getTransactionById(db, editingId!);
      if (!tx) return;

      const association = await db.getFirstAsync(
        "SELECT 1 FROM shift_payments WHERE transactionId=? LIMIT 1",
        [tx.id],
      );
      setLinked(!!association);
      setType(tx.type);
      setTitle(tx.title);
      setNotes(visibleTransactionNotes(tx.notes) ?? "");
      setAmount((tx.amountCents / 100).toFixed(2).replace(".", ","));
      setSelectedDate(fromISODate(tx.dateISO));
      if (tx.type === "income") {
        setIncomeCategory(tx.category);
      } else {
        setExpenseCategory(tx.category);
      }

      const kmValue =
        tx.distanceMeters !== null
          ? (tx.distanceMeters / 1000)
              .toFixed(3)
              .replace(/0+$/, "")
              .replace(/\.$/, "")
              .replace(".", ",")
          : "";
      setHadDistance(tx.distanceMeters !== null);
      setKm(kmValue);
    })();
  }, [db, isEditing, editingId]);

  useEffect(() => {
    if (isEditing || suggestionChosen || title.trim().length < 2) {
      setTitleSuggestions([]);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      void suggestTransactionTitlesCore(db, title, type)
        .then((options) => {
          if (active) setTitleSuggestions(options);
        })
        .catch(() => {
          if (active) setTitleSuggestions([]);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [db, isEditing, suggestionChosen, title, type]);

  function chooseTitleSuggestion(option: TitleSuggestion) {
    setTitle(option.title);
    setSuggestionChosen(true);
    setTitleSuggestions([]);
    if (shiftId) return;
    if (type === "income") {
      if (IncomeCategoryOptions.some((c) => c.key === option.category)) {
        setIncomeCategory(option.category as IncomeCategory);
      }
    } else if (ExpenseCategoryOptions.some((c) => c.key === option.category)) {
      setExpenseCategory(option.category as ExpenseCategory);
    }
  }

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideY, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fade, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [slideY, fade]);

  const inline =
    !isEditing &&
    !shiftId &&
    type === "income" &&
    incomeCategory === "delivery" &&
    nextStep !== "none";
  async function handleSave(target?: PaymentTarget) {
    if (!title.trim()) {
      Alert.alert("Erro", "Por favor, insira um título para a transação.");
      return;
    }
    if (!amount.trim() || cents <= 0) {
      Alert.alert(
        "Erro",
        "Por favor, insira um valor válido (maior que zero).",
      );
      return;
    }
    if (type === "income" && !incomeCategory) {
      Alert.alert("Erro", "Selecione uma categoria para a entrada.");
      return;
    }

    if (!Number.isSafeInteger(cents) || saving.current) return;
    if (shiftId && (type !== "income" || incomeCategory !== "delivery")) {
      Alert.alert(
        "Repasse",
        "Escolha a categoria Entregas para vincular ao turno.",
      );
      return;
    }
    saving.current = true;
    try {
      if (linked && editingId) {
        const before = await getTransactionById(db, editingId);
        if (!before) throw Error("Entrada indisponível.");
        if (
          type !== "income" ||
          incomeCategory !== "delivery" ||
          cents !== before.amountCents
        ) {
          const ok = await new Promise<boolean>((resolve) =>
            Alert.alert(
              "Desvincular turnos?",
              "Alterar valor, tipo ou categoria desta entrada libera os repasses vinculados. Confira os turnos novamente após salvar.",
              [
                {
                  text: "Cancelar",
                  style: "cancel",
                  onPress: () => resolve(false),
                },
                { text: "Salvar e desvincular", onPress: () => resolve(true) },
              ],
            ),
          );
          if (!ok) {
            saving.current = false;
            return;
          }
        }
      }
      if (inline && !target) throw Error("Escolha ou preencha o turno.");
      const meters = inline ? units(km, 3, "Distância") : kmToMeters(km);
      if (
        target &&
        typeof target !== "string" &&
        (target.shift.grossCents !== cents ||
          (meters !== null && target.shift.distanceMeters !== meters))
      )
        throw Error("Atualize a prévia do turno.");
      const base = {
        dateISO,
        amountCents: cents,
        title: title.trim(),
        notes: notes.trim() || null,
      };
      const payload =
        type === "income"
          ? {
              ...base,
              type,
              category: incomeCategory,
              distanceMeters: meters,
            }
          : { ...base, type, category: expenseCategory, distanceMeters: null };
      if (target || shiftId) {
        await createPaidEntry(db, payload, target ?? shiftId!);
      } else {
        const id = isEditing
          ? editingId!
          : await insertTransaction(db, payload);
        if (isEditing) await updateTransaction(db, id, payload);
        if (
          type === "income" &&
          incomeCategory === "delivery" &&
          nextStep !== "none"
        ) {
          router.replace({
            pathname: nextStep === "link" ? "/payments" : "/shifts",
            params: { transactionId: String(id) },
          });
          return;
        }
      }
      router.back();
    } catch (e) {
      Alert.alert(
        "Confira o lançamento",
        e instanceof Error ? e.message : "Não foi possível salvar.",
      );
      saving.current = false;
    }
  }

  return (
    <View style={styles.overlay}>
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!saving.current) router.back();
        }}
      />

      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Animated.View
          style={[
            styles.container,
            {
              paddingBottom: insets.bottom + 12,
              transform: [{ translateY: slideY }], //anima a subida
            },
          ]}
        >
          <KeyboardAwareScrollView
            ref={scroll}
            enableOnAndroid
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            extraScrollHeight={16}
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            {!shiftId && (
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 15 }}>
                <Pressable
                  style={[
                    styles.input,
                    { flex: 1, alignItems: "center" },
                    type === "income" && {
                      borderColor: "#FFB35A",
                      backgroundColor: "rgba(255,179,90,0.18)",
                    },
                    type === "expense" && {
                      transform: [{ scale: 0.95 }],
                    },
                  ]}
                  onPress={() => {
                    setType("income");
                  }}
                >
                  <Text style={styles.toggleText}>Entrada</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.input,
                    { flex: 1, alignItems: "center" },
                    type === "expense" && {
                      borderColor: "#FFB35A",
                      backgroundColor: "rgba(255,179,90,0.18)",
                    },
                    type === "income" && { transform: [{ scale: 0.95 }] },
                  ]}
                  onPress={() => {
                    setType("expense");
                    setKm(""); // limpa km (não faz sentido em expense)
                    if (!expenseCategory) {
                      setExpenseCategory("other");
                    }
                  }}
                >
                  <Text style={styles.toggleText}>Saída</Text>
                </Pressable>
              </View>
            )}
            <View style={styles.formGroup}>
              <>
                <Text style={styles.label}>Data</Text>
                <Pressable
                  onPress={() => setShowPicker(true)}
                  style={[
                    styles.input,
                    { justifyContent: "center", height: 45 },
                  ]}
                >
                  <Text style={styles.dateText}>{dateISO}</Text>
                </Pressable>
                {showPicker && (
                  <DateTimePicker
                    value={selectedDate}
                    mode="date"
                    onChange={onChangeDate}
                  />
                )}
              </>
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Valor da transação R$</Text>
              <TextInput
                placeholder="0,00"
                keyboardType={Platform.select({
                  ios: "decimal-pad",
                  android: "numeric",
                })}
                value={amount}
                onChangeText={setAmount}
                style={styles.input}
                placeholderTextColor="rgba(255,255,255,0.45)"
              />
            </View>
            {type === "income" && (!personal || !!shiftId || hadDistance) && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>KM rodados (opcional)</Text>
                <TextInput
                  placeholder="Ex: 23,5"
                  keyboardType="numeric"
                  value={km}
                  onChangeText={setKm}
                  style={styles.input}
                  placeholderTextColor="rgba(255,255,255,0.45)"
                />
              </View>
            )}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Nome da transação</Text>
              <TextInput
                placeholder="Ex: Salário, Mercado..."
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  setSuggestionChosen(false);
                }}
                style={[styles.input]}
                placeholderTextColor="rgba(255,255,255,0.45)"
              />
              {titleSuggestions.length > 0 ? (
                <View
                  style={{
                    backgroundColor: "#282638",
                    borderRadius: 12,
                    padding: 6,
                    gap: 4,
                  }}
                >
                  <Text
                    style={{
                      color: "#BAB7CF",
                      fontSize: 12,
                      paddingHorizontal: 6,
                    }}
                  >
                    Seus lançamentos anteriores
                  </Text>
                  {titleSuggestions.map((option, index) => (
                    <Pressable
                      key={option.title + option.category + index}
                      style={{
                        paddingVertical: 9,
                        paddingHorizontal: 10,
                        borderRadius: 8,
                      }}
                      onPress={() => chooseTitleSuggestion(option)}
                    >
                      <Text
                        style={{
                          color: "#FFFFFF",
                          fontSize: 14,
                          fontWeight: "600",
                        }}
                      >
                        {option.title}
                      </Text>
                      <Text style={{ color: "#B9B4CC", fontSize: 12 }}>
                        {type === "income"
                          ? (IncomeCategoryOptions.find(
                              (c) => c.key === option.category,
                            )?.label ?? option.category)
                          : (ExpenseCategoryOptions.find(
                              (c) => c.key === option.category,
                            )?.label ?? option.category)}
                        {" · "}
                        {option.occurrences} registro(s)
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
            {type === "income" && !shiftId && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>Categoria</Text>
                <Text style={styles.helperText}>
                  {personal
                    ? "Escolha a origem da entrada."
                    : "Define como esta entrada participa das projeções."}
                </Text>

                <View style={styles.chipsRow}>
                  {IncomeCategoryOptions.map((c) => {
                    const selected = incomeCategory === c.key;

                    return (
                      <Pressable
                        key={c.key}
                        onPress={() =>
                          setIncomeCategory(selected ? null : c.key)
                        }
                        style={({ pressed }) => [
                          styles.chip,
                          selected && styles.chipSelected,
                          pressed && {
                            opacity: 0.6,
                            transform: [{ scale: 0.97 }],
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected && styles.chipTextSelected,
                          ]}
                        >
                          {c.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
            {type === "income" &&
              incomeCategory === "delivery" &&
              (!personal || !!shiftId) && (
                <View style={styles.formGroup}>
                  <Text style={styles.label}>
                    {shiftId ? "Recebimento do turno" : "Turno (opcional)"}
                  </Text>
                  <Text style={styles.helperText}>
                    {shiftId
                      ? "Use até duas casas decimais, sem separador de milhar. Confira a data do recebimento. Se já consta no extrato, volte e vincule a entrada existente."
                      : "Salve a entrada uma única vez. Para vincular, use até duas casas decimais sem separador de milhar."}
                  </Text>
                  {!shiftId && (
                    <View style={styles.chipsRow}>
                      {(
                        [
                          ["none", "Só lançamento"],
                          ["create", "Novo turno"],
                          ["link", "Vincular turno"],
                        ] as const
                      ).map(([key, name]) => (
                        <Pressable
                          key={key}
                          accessibilityRole="button"
                          accessibilityState={{ selected: nextStep === key }}
                          onPress={() => setNextStep(key)}
                          style={[
                            styles.chip,
                            nextStep === key && styles.chipSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              nextStep === key && styles.chipTextSelected,
                            ]}
                          >
                            {name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              )}
            {type === "expense" && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>Categoria</Text>
                <Text style={styles.helperText}>
                  (Opcional) Ajuda nas estatísticas do mês.
                </Text>

                <View style={styles.chipsRow}>
                  {(personal
                    ? [...ExpenseCategoryOptions].sort(
                        (a, b) =>
                          Number(
                            ["fuel", "maintenance", "vehicle"].includes(a.key),
                          ) -
                          Number(
                            ["fuel", "maintenance", "vehicle"].includes(b.key),
                          ),
                      )
                    : ExpenseCategoryOptions
                  ).map((c) => {
                    const selected = expenseCategory === c.key;
                    return (
                      <Pressable
                        key={c.key}
                        onPress={() =>
                          setExpenseCategory(selected ? null : c.key)
                        }
                        style={({ pressed }) => [
                          styles.chip,
                          selected && styles.chipSelected,
                          pressed && {
                            opacity: 0.6,
                            transform: [{ scale: 0.97 }],
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected && styles.chipTextSelected,
                          ]}
                        >
                          {c.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Descrição</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                multiline
                returnKeyType="done"
                submitBehavior="blurAndSubmit"
                onSubmitEditing={() => {
                  Keyboard.dismiss();
                }}
                placeholder="Notas adicionais (opcional)"
                style={[styles.input, styles.textarea]}
                placeholderTextColor="rgba(255,255,255,0.45)"
              />
            </View>
            {inline ? (
              <View
                style={{ gap: 12 }}
                onLayout={(e) => {
                  offset.current = e.nativeEvent.layout.y;
                }}
              >
                <EntryShift
                  key={nextStep}
                  mode={nextStep}
                  dateISO={dateISO}
                  cents={cents}
                  km={km}
                  save={handleSave}
                  scroll={(y) =>
                    scroll.current?.scrollToPosition(
                      0,
                      offset.current + y,
                      false,
                    )
                  }
                />
              </View>
            ) : (
              <Pressable
                style={({ pressed }) => [
                  styles.saveButton,
                  !canSave && { opacity: 0.5 },
                  pressed && { opacity: 0.6, transform: [{ scale: 0.97 }] },
                ]}
                onPress={() => handleSave()}
                disabled={!canSave}
              >
                <Text style={styles.saveButtonText}>
                  {shiftId
                    ? "Registrar entrada e vincular"
                    : type === "income" &&
                        incomeCategory === "delivery" &&
                        nextStep !== "none"
                      ? "Salvar entrada e continuar"
                      : isEditing
                        ? "Salvar Alterações"
                        : "Salvar"}
                </Text>
              </Pressable>
            )}
          </KeyboardAwareScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

export const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "transparent",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  kav: {
    flex: 1,
    justifyContent: "flex-end",
  },
  container: {
    padding: 20,
    backgroundColor: "rgba(10,10,26,0.96)",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    maxHeight: "80%",
  },
  formGroup: {
    marginBottom: 15,
  },
  label: {
    fontSize: 16,
    marginBottom: 5,
    fontWeight: "500",
    color: "rgba(255,255,255,0.85)",
  },
  dateText: {
    color: "rgba(255,255,255,0.95)",
    fontSize: 16,
    fontFamily: "Nunito_400Regular",
  },
  input: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: "rgba(255,255,255,0.95)",
  },
  textarea: {
    height: 80,
    textAlignVertical: "top",
  },
  toggleText: {
    color: "rgba(255,255,255,0.95)",
  },
  saveButton: {
    marginTop: 20,
    paddingVertical: 15,
    borderRadius: 8,
    alignItems: "center",
    backgroundColor: "#28a745",
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 10,
  },
  chip: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  chipSelected: {
    borderColor: "#FFB35A",
    backgroundColor: "rgba(255,179,90,0.18)",
  },
  chipText: {
    fontSize: 14,
    color: "rgba(255,255,255,0.80)",
  },
  chipTextSelected: {
    fontWeight: "700",
  },
  helperText: {
    fontSize: 11,
    opacity: 0.7,
    color: "rgba(255,255,255,0.70)",
  },
});
