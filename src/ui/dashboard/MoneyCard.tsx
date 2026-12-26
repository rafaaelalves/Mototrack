import { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import type { Transaction, TransactionType } from "@/src/domain/transaction";
import { categoriesForMonth, resultShare } from "@/src/domain/dashboard";
import { formatBRL, formatSignedBRL } from "@/src/utils/format";
import { buildExpenseBreakdown } from "@/src/domain/expenseBreakdown";
import {
  CategoryDonutChart,
  getCategoryDonutColor,
} from "@/src/ui/charts/CategoryDonutChart";

type Open = (kind: TransactionType, category?: string) => void;
const percent = (p: number) => String(p).replace(".", ",") + "%";
export function MoneyCard({
  income,
  expense,
  count,
  open,
  delta,
  through,
  current,
}: {
  income: number;
  expense: number;
  count: number;
  open: Open;
  delta: number | null;
  through: number | null;
  current: boolean;
}) {
  const router = useRouter();
  const net = income - expense,
    share = resultShare(income, expense);
  const over = net < 0;
  return (
    <View style={s.card}>
      <Text style={s.note}>
        {current ? "Resultado até hoje" : "Resultado registrado"} · {count}{" "}
        {count === 1 ? "lançamento" : "lançamentos"}
      </Text>
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[s.big, over && s.loss]}
      >
        R$ {formatSignedBRL(net)}
      </Text>
      {count === 0 ? (
        <Text style={s.note}>
          {current
            ? "Comece com uma entrada ou saída. O resumo acompanha o que você registrar."
            : "Nenhum lançamento neste mês."}
        </Text>
      ) : (
        <>
          <Text style={s.note}>
            {share === null
              ? "Sem entradas para calcular o percentual."
              : over
                ? "As saídas superaram as entradas em " +
                  (share === 0 ? "menos de 0,1%" : percent(Math.abs(share))) +
                  "."
                : net === 0
                  ? "As entradas cobriram exatamente as saídas."
                  : "Restaram " +
                    (share === 0 ? "menos de 0,1%" : percent(share)) +
                    " das entradas após as saídas."}
          </Text>
          {!!income && (
            <View style={s.track}>
              <View
                style={{
                  height: 7,
                  width: `${Math.min(100, (100 * expense) / income)}%`,
                  backgroundColor: "#FC8984",
                }}
              />
            </View>
          )}
          <View style={s.row}>
            {(["income", "expense"] as const).map((kind) => (
              <Pressable
                accessibilityRole="button"
                key={kind}
                onPress={() => open(kind)}
                style={({ pressed }) => [s.col, pressed && s.dim]}
              >
                <Text style={[s.bold, kind === "income" ? s.gain : s.loss]}>
                  {kind === "income" ? "↙ Entradas" : "↗ Saídas"} ›
                </Text>
                <Text style={s.bold} adjustsFontSizeToFit numberOfLines={1}>
                  R$ {formatBRL(kind === "income" ? income : expense)}
                </Text>
              </Pressable>
            ))}
          </View>
          {delta !== null && (
            <Text style={s.note}>
              Resultado{" "}
              {delta === 0
                ? "igual ao do mês anterior"
                : "R$ " +
                  formatBRL(delta) +
                  (delta > 0 ? " acima" : " abaixo") +
                  " do mês anterior"}
              {through !== null
                ? " · até o dia " + through + " nos dois meses"
                : ""}
            </Text>
          )}
          <Text style={s.note}>
            Somente lançamentos registrados. O saldo bancário pode ser
            diferente.
          </Text>
        </>
      )}
      {current && (
        <View style={s.row}>
          {(["income", "expense"] as const).map((kind) => (
            <Pressable
              accessibilityRole="button"
              key={kind}
              style={({ pressed }) => [s.action, pressed && s.dim]}
              onPress={() =>
                router.push({ pathname: "/newEntry", params: { kind } })
              }
            >
              <Text style={s.accent}>
                {kind === "income" ? "+ Entrada" : "− Saída"}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
export function CategoryCard({
  items,
  open,
}: {
  items: Transaction[];
  open: Open;
}) {
  const [type, setType] = useState<TransactionType>("expense");
  const [all, show] = useState(false);
  const groups = categoriesForMonth(items, type);
  const donut = buildExpenseBreakdown(groups, 5);
  const compact = !all && groups.length > 5;
  const total = groups.reduce((sum, g) => sum + g.value, 0);
  return (
    <View style={s.card}>
      <View style={s.row}>
        {(["expense", "income"] as const).map((t) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: t === type }}
            key={t}
            onPress={() => {
              setType(t);
              show(false);
            }}
            style={[s.action, t === type && s.selected]}
          >
            <Text style={[s.bold, t === type && { color: "#16152B" }]}>
              {t === "income" ? "Entradas" : "Saídas"}
            </Text>
          </Pressable>
        ))}
      </View>
      {!groups.length ? (
        <Text style={s.note}>
          {type === "income"
            ? "Nenhuma entrada registrada neste mês."
            : "Nenhuma saída registrada neste mês."}
        </Text>
      ) : (
        <>
          <View style={s.row}>
            {donut.length > 1 && (
              <CategoryDonutChart data={donut} size={86} strokeWidth={12} />
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.note}>
                {type === "income" ? "Entradas" : "Saídas"} por categoria
              </Text>
              <Text style={s.title}>R$ {formatBRL(total)}</Text>
              <Text style={s.note}>Toque para ver os lançamentos.</Text>
            </View>
          </View>
          {groups.slice(0, compact ? 4 : groups.length).map((g, i) => (
            <Pressable
              accessibilityRole="button"
              key={g.key}
              onPress={() => open(type, g.key)}
              style={({ pressed }) => [s.line, pressed && s.dim]}
            >
              <View
                style={[s.dot, { backgroundColor: getCategoryDonutColor(i) }]}
              />
              <Text style={[s.bold, { flex: 1 }]}>{g.label}</Text>
              <Text style={s.note}>{percent(g.percent)}</Text>
              <Text style={s.bold}>R$ {formatBRL(g.value)} ›</Text>
            </Pressable>
          ))}
          {groups.length > 5 && (
            <Pressable
              accessibilityRole="button"
              style={s.more}
              onPress={() => show(!all)}
            >
              <Text style={s.accent}>
                {all
                  ? "Mostrar menos"
                  : "Outras categorias · R$ " +
                    formatBRL(
                      groups.slice(4).reduce((sum, g) => sum + g.value, 0),
                    ) +
                    "  ⌄"}
              </Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    gap: 12,
    marginTop: 14,
    backgroundColor: "#19192F",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#38384E",
    padding: 17,
  },
  big: { fontSize: 34, fontWeight: "800", color: "#F6F5FF", letterSpacing: -1 },
  title: { fontSize: 20, color: "white", fontWeight: "700" },
  note: { fontSize: 13, lineHeight: 19, color: "#C1C0D2" },
  bold: { fontSize: 14, fontWeight: "700", color: "#F7F6FF" },
  gain: { color: "#71DFB1" },
  loss: { color: "#FC8984" },
  track: {
    height: 7,
    borderRadius: 6,
    backgroundColor: "#71DFB1",
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  col: { flex: 1, minWidth: 105, gap: 6, paddingVertical: 4 },
  action: {
    flex: 1,
    minWidth: 105,
    minHeight: 45,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 14,
    backgroundColor: "#353044",
  },
  more: { minHeight: 44, justifyContent: "center" },
  selected: { backgroundColor: "#FFB35A" },
  accent: { fontSize: 15, fontWeight: "700", color: "#FFCA8B" },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 46,
    borderTopColor: "#35354C",
    borderTopWidth: 1,
    paddingTop: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 5 },
  dim: { opacity: 0.65 },
});
