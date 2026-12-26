import { listTransactionsByDateRange } from "@/src/db/transactions";
import { isRunRateIncomeCategory } from "@/src/domain/categories";
import { canProject, comparison } from "@/src/domain/dashboard";
import { MoneyCard, CategoryCard } from "@/src/ui/dashboard/MoneyCard";
import { WorkCard } from "@/src/ui/dashboard/WorkCard";
import { useDashboard } from "@/src/ui/dashboard/Preferences";
import { calculateMonthlyProjection } from "@/src/domain/monthlyProjection";
import { Transaction, computePeriodStats } from "@/src/domain/transaction";
import { MonthlyIncomeExpenseChart } from "@/src/ui/charts/MonthlyIncomeExpenseChart";
import { WeeklyIncomeBarChart } from "@/src/ui/charts/WeeklyIncomeBarChart";
import { getMonthRange, getWeekRangeMonday } from "@/src/utils/date";
import {
  formatBRL,
  formatDay,
  formatSignedBRL,
  monthLabelPT,
  toISODate,
} from "@/src/utils/format";
import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  CardsThreeIcon,
  CaretLeftIcon,
  CaretRightIcon,
  GearSixIcon,
  MinusCircleIcon,
  MotorcycleIcon,
  PlusCircleIcon,
} from "phosphor-react-native";
import { useCallback, useMemo, useState, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

type PeriodMode = "month" | "week";
type PeriodRange = { startISO: string; endISO: string };

function parseISODate(iso: string) {
  return new Date(`${iso}T00:00:00`);
}

function daysBetweenInclusive(startISO: string, endISO: string) {
  const msDay = 24 * 60 * 60 * 1000;
  const start = parseISODate(startISO).getTime();
  const end = parseISODate(endISO).getTime();
  const days = Math.floor((end - start) / msDay) + 1;
  return Math.max(1, days);
}

function previousRangeForMode(
  mode: PeriodMode,
  selectedYear: number,
  selectedMonth: number,
  currentWeekRange: PeriodRange,
): PeriodRange {
  if (mode === "month") {
    const prevMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
    const prevYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
    return getMonthRange(prevYear, prevMonth);
  }

  const weekDaysShown = daysBetweenInclusive(
    currentWeekRange.startISO,
    currentWeekRange.endISO,
  );
  const prevStart = parseISODate(currentWeekRange.startISO);
  prevStart.setDate(prevStart.getDate() - 7);
  const prevEnd = new Date(prevStart);
  prevEnd.setDate(prevEnd.getDate() + (weekDaysShown - 1));

  return { startISO: toISODate(prevStart), endISO: toISODate(prevEnd) };
}

const WEEKDAY_LABELS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

function getWeekdayLabelFromISO(dateISO: string) {
  const date = parseISODate(dateISO);
  return WEEKDAY_LABELS[date.getDay()];
}

function normalizeStoreName(title: string) {
  return title.trim().replace(/\s+/g, " ");
}

export default function Index() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { prefs, save } = useDashboard();
  const delivery = prefs.mode === "delivery";
  const request = useRef(0);
  const [status, setStatus] = useState("loading");
  const insets = useSafeAreaInsets();

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);

  const [monthTransactions, setMonthTransactions] = useState<Transaction[]>([]);
  const [monthPreviousTransactions, setMonthPreviousTransactions] = useState<
    Transaction[]
  >([]);

  const [weekTransactions, setWeekTransactions] = useState<Transaction[]>([]);
  const [weekPreviousTransactions, setWeekPreviousTransactions] = useState<
    Transaction[]
  >([]);

  const weekRunRateIncomeTransactions = useMemo(
    () =>
      weekTransactions.filter(
        (transaction) =>
          transaction.type === "income" &&
          isRunRateIncomeCategory(transaction.category),
      ),
    [weekTransactions],
  );

  const previousWeekRunRateIncomeTransactions = useMemo(
    () =>
      weekPreviousTransactions.filter(
        (transaction) =>
          transaction.type === "income" &&
          isRunRateIncomeCategory(transaction.category),
      ),
    [weekPreviousTransactions],
  );

  const weekStats = useMemo(
    () => computePeriodStats(weekRunRateIncomeTransactions),
    [weekRunRateIncomeTransactions],
  );

  const previousWeekStats = useMemo(
    () => computePeriodStats(previousWeekRunRateIncomeTransactions),
    [previousWeekRunRateIncomeTransactions],
  );

  const monthStats = useMemo(
    () => computePeriodStats(monthTransactions),
    [monthTransactions],
  );

  const weekIncomeDiffCents =
    weekStats.incomeCents - previousWeekStats.incomeCents;
  const monthLabel = monthLabelPT({
    year: selectedYear,
    month: selectedMonth,
  });
  const headerTitle = monthLabel;

  const todayKey = toISODate(new Date());

  const currentWeekRange = useMemo(
    () =>
      getWeekRangeMonday(parseISODate(todayKey), {
        clampEndToToday: true,
      }),
    [todayKey],
  );

  const isCurrentMonth =
    selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;

  const monthKey = selectedYear + "-" + String(selectedMonth).padStart(2, "0");
  const load = useCallback(async () => {
    const token = ++request.current;
    setStatus("loading");
    try {
      const monthRange = getMonthRange(selectedYear, selectedMonth);
      const monthPreviousRange = previousRangeForMode(
        "month",
        selectedYear,
        selectedMonth,
        currentWeekRange,
      );

      const weekRange = currentWeekRange;
      const weekPreviousRange = previousRangeForMode(
        "week",
        selectedYear,
        selectedMonth,
        currentWeekRange,
      );

      const [monthItems, monthPreviousItems, weekItems, weekPreviousItems] =
        await Promise.all([
          listTransactionsByDateRange(
            db,
            monthRange.startISO,
            isCurrentMonth ? todayKey : monthRange.endISO,
          ),
          listTransactionsByDateRange(
            db,
            monthPreviousRange.startISO,
            monthPreviousRange.endISO,
          ),
          listTransactionsByDateRange(db, weekRange.startISO, weekRange.endISO),
          listTransactionsByDateRange(
            db,
            weekPreviousRange.startISO,
            weekPreviousRange.endISO,
          ),
        ]);

      if (token !== request.current) return;
      setMonthTransactions(monthItems);
      setMonthPreviousTransactions(monthPreviousItems);

      setWeekTransactions(weekItems);
      setWeekPreviousTransactions(weekPreviousItems);
      setStatus(monthKey);
    } catch {
      if (request.current === token) setStatus("error");
    }
  }, [
    db,
    selectedYear,
    selectedMonth,
    currentWeekRange,
    isCurrentMonth,
    todayKey,
    monthKey,
  ]);

  const previewTransactions = useMemo(
    () => monthTransactions.slice(0, 5),
    [monthTransactions],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        request.current++;
      };
    }, [load]),
  );

  const incomeCents = monthStats.incomeCents;
  const expenseCents = monthStats.expenseCents;
  const delta = comparison(
    monthTransactions,
    monthPreviousTransactions,
    isCurrentMonth ? now.getDate() : null,
    new Date(selectedYear, selectedMonth - 1, 0).getDate(),
  );
  const project =
    delivery && prefs.weekly && isCurrentMonth && canProject(monthTransactions);
  function open(kind: "expense" | "income", category?: string) {
    router.push({
      pathname: "/transactions",
      params: {
        year: String(selectedYear),
        month: String(selectedMonth),
        kind,
        category,
        through: isCurrentMonth ? todayKey : undefined,
      },
    });
  }

  const incomeTransactions = useMemo(
    () => monthTransactions.filter((item) => item.type === "income"),
    [monthTransactions],
  );

  const runRateIncomeTransactions = useMemo(
    () =>
      incomeTransactions.filter((transaction) =>
        isRunRateIncomeCategory(transaction.category),
      ),
    [incomeTransactions],
  );

  const projection = useMemo(() => {
    const currentDate = new Date();
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();

    const isSelectedCurrentMonth =
      currentDate.getFullYear() === selectedYear &&
      currentDate.getMonth() + 1 === selectedMonth;

    const elapsedDays = isSelectedCurrentMonth
      ? currentDate.getDate()
      : daysInMonth;

    return calculateMonthlyProjection({
      transactions: monthTransactions,
      elapsedDays,
      daysInMonth,
    });
  }, [monthTransactions, selectedYear, selectedMonth]);

  const bestWeekdayInsight = useMemo(() => {
    const totalsByWeekday = new Map<string, number>();

    for (const item of runRateIncomeTransactions) {
      const weekday = getWeekdayLabelFromISO(item.dateISO);
      const currentTotal = totalsByWeekday.get(weekday) ?? 0;

      totalsByWeekday.set(weekday, currentTotal + item.amountCents);
    }

    const best = Array.from(totalsByWeekday.entries()).sort(
      (a, b) => b[1] - a[1],
    )[0];

    if (!best) {
      return null;
    }

    return {
      label: best[0],
      valueCents: best[1],
    };
  }, [runRateIncomeTransactions]);

  const bestStoreInsight = useMemo(() => {
    const totalsByStore = new Map<string, number>();

    for (const item of runRateIncomeTransactions) {
      const storeName = normalizeStoreName(item.title);

      if (!storeName) continue;

      const currentTotal = totalsByStore.get(storeName) ?? 0;

      totalsByStore.set(storeName, currentTotal + item.amountCents);
    }

    const best = Array.from(totalsByStore.entries()).sort(
      (a, b) => b[1] - a[1],
    )[0];

    if (!best) {
      return null;
    }

    return {
      label: best[0],
      valueCents: best[1],
    };
  }, [runRateIncomeTransactions]);

  function handleMonthChange(delta: number) {
    let newMonth = selectedMonth + delta;
    let newYear = selectedYear;

    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    } else if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }

    setSelectedMonth(newMonth);
    setSelectedYear(newYear);
  }

  const Separator = () => <View style={styles.separator} />;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandText}>Mototrack</Text>
            <Text style={styles.brandSubtitle}>Resumo mensal</Text>
          </View>

          {delivery && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Turnos e custos da moto"
              onPress={() => router.push("/shifts")}
              style={({ pressed }) => [
                styles.shiftsButton,
                pressed && { opacity: 0.7 },
              ]}
            >
              <MotorcycleIcon size={21} weight="duotone" color="#FFB35A" />
              <Text style={styles.shiftsLabel}>Turnos</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityLabel="Configurações"
            style={({ pressed }) => [
              styles.settingsButton,
              pressed && { opacity: 0.6, transform: [{ scale: 0.97 }] },
            ]}
            onPress={() => router.push("/settings")}
          >
            <GearSixIcon
              size={22}
              weight="duotone"
              color="rgba(255,255,255,0.8)"
            />
          </Pressable>
        </View>

        <View style={styles.modeRow}>
          {(["delivery", "personal"] as const).map((mode) => (
            <Pressable
              key={mode}
              accessibilityRole="button"
              accessibilityState={{ selected: prefs.mode === mode }}
              style={[styles.mode, prefs.mode === mode && styles.active]}
              onPress={() => save({ ...prefs, mode })}
            >
              <Text
                style={
                  prefs.mode === mode ? styles.shiftsLabel : styles.periodLabel
                }
              >
                {mode === "delivery" ? "Entregas" : "Pessoal"}
              </Text>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/settings")}
            style={{ paddingVertical: 12 }}
          >
            <Text style={styles.periodLabel}>Personalizar ›</Text>
          </Pressable>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 24 + insets.bottom },
        ]}
      >
        <View style={{ paddingHorizontal: 20 }}>
          <View style={styles.periodHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mês anterior"
              onPress={() => handleMonthChange(-1)}
              style={styles.periodArrowButton}
            >
              <CaretLeftIcon color="#FFCA8B" />
            </Pressable>
            <Text style={styles.periodTitle}>{headerTitle}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Próximo mês"
              disabled={isCurrentMonth}
              onPress={() => handleMonthChange(1)}
              style={[
                styles.periodArrowButton,
                isCurrentMonth && { opacity: 0.25 },
              ]}
            >
              <CaretRightIcon color="#FFCA8B" />
            </Pressable>
          </View>
          {status === "error" ? (
            <Pressable style={styles.mainChartCard} onPress={load}>
              <Text style={styles.shiftsLabel}>
                Falha ao carregar. Tentar novamente
              </Text>
            </Pressable>
          ) : status !== monthKey ? (
            <Text style={styles.brandSubtitle}>Carregando resumo…</Text>
          ) : (
            <>
              <MoneyCard
                income={incomeCents}
                expense={expenseCents}
                count={monthTransactions.length}
                open={open}
                {...delta}
                current={isCurrentMonth}
              />
              {delivery && prefs.work && <WorkCard month={monthKey} />}
              {prefs.categories && monthTransactions.length > 0 && (
                <CategoryCard
                  key={monthKey}
                  items={monthTransactions}
                  open={open}
                />
              )}
              {prefs.chart && monthTransactions.length > 0 && (
                <View style={styles.monthlyChartCard}>
                  <Text style={styles.chartCardTitle}>Evolução do mês</Text>
                  {!!monthPreviousTransactions.length && (
                    <Text style={styles.brandSubtitle}>
                      As linhas mais claras mostram o mês anterior.
                    </Text>
                  )}
                  <MonthlyIncomeExpenseChart
                    year={selectedYear}
                    month={selectedMonth}
                    showProjection={project}
                    currentTransactions={monthTransactions}
                    previousTransactions={monthPreviousTransactions}
                  />
                </View>
              )}
              {delivery &&
                prefs.weekly &&
                isCurrentMonth &&
                weekRunRateIncomeTransactions.length > 0 && (
                  <View style={styles.mainChartCard}>
                    <View style={styles.chartCardHeader}>
                      <View>
                        <Text style={styles.chartCardTitle}>
                          Entregas na semana
                        </Text>

                        <View style={styles.chartMetricRow}>
                          <Text style={styles.chartMetricValue}>
                            R$ {formatBRL(weekStats.incomeCents)}
                          </Text>
                          <Text style={styles.chartMetricSuffix}>total</Text>
                        </View>
                      </View>

                      {!!previousWeekRunRateIncomeTransactions.length && (
                        <View style={styles.compareBadge}>
                          <Text
                            style={[
                              styles.compareBadgeValue,
                              weekIncomeDiffCents > 0
                                ? styles.positive
                                : weekIncomeDiffCents < 0
                                  ? styles.negative
                                  : null,
                            ]}
                          >
                            {weekIncomeDiffCents === 0
                              ? "R$ 0,00"
                              : `R$ ${formatSignedBRL(weekIncomeDiffCents)}`}
                          </Text>
                          <Text style={styles.compareBadgeLabel}>
                            vs. semana anterior até o mesmo dia
                          </Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.weeklyChartViewport}>
                      <WeeklyIncomeBarChart
                        transactions={weekRunRateIncomeTransactions}
                      />
                    </View>
                  </View>
                )}
              {delivery &&
                prefs.weekly &&
                runRateIncomeTransactions.length > 0 && (
                  <View style={styles.mainChartCard}>
                    <Text style={styles.chartCardTitle}>
                      Recebimentos de entregas
                    </Text>
                    <Text style={styles.chartMetricValue}>
                      R${" "}
                      {formatBRL(
                        project
                          ? projection.projectedRunRateIncomeCents
                          : runRateIncomeTransactions.reduce(
                              (total, x) => total + x.amountCents,
                              0,
                            ),
                      )}
                    </Text>
                    <Text style={styles.brandSubtitle}>
                      {project
                        ? "Tendência até o fim do mês pela média diária recebida."
                        : isCurrentMonth
                          ? "Recebido até hoje. A tendência aparece com recebimentos em três datas."
                          : "Recebido no mês."}
                    </Text>
                    {bestWeekdayInsight && canProject(monthTransactions) && (
                      <Text style={styles.brandSubtitle}>
                        Maior soma por dia de recebimento ·{" "}
                        {bestWeekdayInsight.label} · R${" "}
                        {formatBRL(bestWeekdayInsight.valueCents)}
                      </Text>
                    )}
                    {bestStoreInsight &&
                      runRateIncomeTransactions.length > 1 && (
                        <Text style={styles.brandSubtitle}>
                          Maior soma por título · {bestStoreInsight.label} · R${" "}
                          {formatBRL(bestStoreInsight.valueCents)}
                        </Text>
                      )}
                  </View>
                )}
              <View style={styles.previewHeader}>
                <Text style={styles.previewTitle}>Últimos lançamentos</Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.allButton,
                    pressed && { opacity: 0.7, transform: [{ scale: 0.97 }] },
                  ]}
                  onPress={() =>
                    router.push({
                      pathname: "/transactions",
                      params: {
                        year: String(selectedYear),
                        month: String(selectedMonth),
                      },
                    })
                  }
                >
                  <CardsThreeIcon size={18} weight="bold" color="#1b7a33" />
                  <Text style={styles.allButtonText}>Ver todos</Text>
                </Pressable>
              </View>

              {previewTransactions.length > 0 && (
                <View style={styles.transactionList}>
                  {previewTransactions.map((item, index) => (
                    <View key={item.id}>
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: "/transaction/[id]",
                            params: { id: String(item.id) },
                          })
                        }
                      >
                        <View style={styles.transactionItemList}>
                          {item.type === "expense" ? (
                            <MinusCircleIcon
                              size={24}
                              weight="duotone"
                              color="#ff3b30"
                            />
                          ) : (
                            <PlusCircleIcon
                              size={24}
                              weight="duotone"
                              color="#28a745"
                            />
                          )}

                          <View style={styles.dayCol}>
                            <Text style={styles.dayText}>Dia</Text>
                            <Text style={styles.dayNumber}>
                              {formatDay(item.dateISO)}
                            </Text>
                          </View>

                          <View style={styles.transactionContent}>
                            <View style={styles.transactionHeader}>
                              <Text style={styles.titleText} numberOfLines={1}>
                                {item.title}
                              </Text>

                              <Text
                                style={[
                                  styles.amountText,
                                  item.type === "income"
                                    ? styles.amountIncome
                                    : styles.amountExpense,
                                ]}
                              >
                                {item.type === "income" ? "+" : "-"}
                                R$ {formatBRL(item.amountCents)}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </Pressable>

                      {index < previewTransactions.length - 1 ? (
                        <Separator />
                      ) : null}
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 10,
  },
  modeRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 12,
  },
  mode: {
    paddingHorizontal: 12,
    borderRadius: 18,
    minHeight: 44,
    justifyContent: "center",
  },
  active: { backgroundColor: "rgba(255,179,90,0.14)" },
  header: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandText: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: "rgba(255,255,255,0.94)",
  },
  brandSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "rgba(255,255,255,0.56)",
  },
  mainChartCard: {
    marginTop: 14,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(255,255,255,0.055)",
  },

  chartCardHeader: {
    flexWrap: "wrap",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 14,
  },

  chartCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "rgba(255,255,255,0.82)",
  },

  chartMetricRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
  },

  chartMetricValue: {
    fontSize: 31,
    lineHeight: 36,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: "rgba(255,255,255,0.96)",
  },

  chartMetricSuffix: {
    marginBottom: 4,
    fontSize: 13,
    color: "rgba(255,255,255,0.56)",
  },

  compareBadge: {
    minWidth: 112,
    maxWidth: "100%",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "flex-end",
    backgroundColor: "rgba(255,179,90,0.10)",
  },

  compareBadgeValue: {
    fontSize: 15,
    fontWeight: "800",
    color: "#FFB35A",
  },

  compareBadgeLabel: {
    marginTop: 2,
    fontSize: 11,
    textAlign: "right",
    color: "rgba(255,255,255,0.58)",
  },

  weeklyChartViewport: {
    height: 145,
    marginTop: 4,
  },
  monthlyChartCard: {
    marginTop: 14,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(255,255,255,0.045)",
  },

  periodHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  periodLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "rgba(255,255,255,0.72)",
  },

  periodSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  periodArrowButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
  },

  periodTitle: {
    minWidth: 112,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    textTransform: "capitalize",
    color: "rgba(255,255,255,0.90)",
  },
  shiftsButton: {
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
    minHeight: 44,
    paddingHorizontal: 12,
    marginRight: 4,
    backgroundColor: "rgba(255,179,90,0.11)",
    borderRadius: 14,
  },
  shiftsLabel: { fontSize: 14, fontWeight: "800", color: "#FFCA8B" },
  settingsButton: {
    padding: 8,
  },
  positive: {
    color: "#28a745",
  },
  negative: {
    color: "#ff3b30",
  },
  previewHeader: {
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "rgba(255,255,255,0.88)",
  },
  allButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 10,
    borderColor: "rgba(255,255,255,0.22)",
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  allButtonText: {
    color: "rgba(255,255,255,0.95)",
    fontSize: 13,
    fontWeight: "700",
  },
  scrollContent: {
    flexGrow: 1,
  },
  transactionList: {
    marginTop: 10,
    paddingBottom: 20,
  },
  transactionItemList: {
    padding: 15,
    backgroundColor: "rgba(255,255,255,0.06)",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dayCol: {
    width: 42,
    alignItems: "center",
  },
  dayText: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 12,
  },
  dayNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: "rgba(255,255,255,0.95)",
  },
  transactionContent: {
    flex: 1,
  },
  transactionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  titleText: {
    flex: 1,
    color: "rgba(255,255,255,0.95)",
    fontWeight: "700",
  },
  amountText: {
    fontSize: 15,
    fontWeight: "700",
  },
  amountIncome: {
    color: "#28a745",
  },
  amountExpense: {
    color: "#ff3b30",
  },
  separator: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.30)",
    marginLeft: 25,
    marginRight: 25,
    opacity: 0.7,
  },
});
