import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { readPayments } from "@/src/db/payments";
import { loadShifts } from "@/src/db/shifts";
import { workSummary } from "@/src/domain/workCard";
import { formatSignedBRL } from "@/src/utils/format";

type Summary = ReturnType<typeof workSummary>;

function money(cents: number) {
  return "R$ " + formatSignedBRL(cents);
}

function Details({ data }: { data: Summary }) {
  const { count, valid, margin, perHour, perKm, paid, pending, unknownGross } =
    data;
  return (
    <View style={s.details}>
      <Text style={s.note}>
        Margem estimada · {valid} de {count} {count === 1 ? "turno" : "turnos"}
      </Text>
      {margin === null ? (
        <Text style={s.amount}>Revise os turnos para ver a margem</Text>
      ) : (
        <View style={s.row}>
          <Text style={[s.margin, margin < 0 && s.negative]}>
            {money(margin)}
          </Text>
          <Text style={s.note}>
            {perHour !== null && money(perHour) + "/h"}
            {perHour !== null && perKm !== null && "  ·  "}
            {perKm !== null && money(perKm) + "/km"}
          </Text>
        </View>
      )}
      <View style={s.divider} />
      {paid !== null && pending !== null && (
        <>
          <View style={s.row}>
            <View style={s.column}>
              <Text style={s.note}>Repasse vinculado</Text>
              <Text style={s.amount}>{money(paid)}</Text>
            </View>
            <View style={s.column}>
              <Text style={s.note}>Pendente de vínculo</Text>
              <Text style={[s.amount, pending > 0 && s.orange]}>
                {money(pending)}
              </Text>
            </View>
          </View>
          <Text style={s.note}>
            Repasses por mês do turno. O caixa segue a data da entrada.
          </Text>
        </>
      )}
      {unknownGross > 0 && (
        <Text style={[s.note, s.orange]}>
          {unknownGross}{" "}
          {unknownGross === 1
            ? "turno sem bruto informado ficou"
            : "turnos sem bruto informado ficaram"}{" "}
          fora dos repasses.
        </Text>
      )}
    </View>
  );
}

export function WorkCard({ month }: { month: string }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    month: string;
    retry: number;
    data: Summary | null;
  }>();

  useFocusEffect(
    useCallback(() => {
      let current = true;
      setResult(undefined);
      async function load() {
        try {
          const { shifts, expenses } = await loadShifts(db);
          if (!current) return;
          const payments = await readPayments(db);
          if (!current) return;
          setResult({
            month,
            retry,
            data: workSummary(month, shifts, expenses, payments, Date.now()),
          });
        } catch {
          if (current) setResult({ month, retry, data: null });
        }
      }
      void load();
      return () => {
        current = false;
      };
    }, [db, month, retry]),
  );

  const data =
    result?.month === month && result.retry === retry ? result.data : undefined;
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={s.title}>Turnos do mês</Text>
        {data && data.count > 0 && (
          <Pressable
            accessibilityRole="button"
            style={s.action}
            onPress={() =>
              router.push({ pathname: "/profit", params: { month } })
            }
          >
            <Text style={s.link}>Rentabilidade ›</Text>
          </Pressable>
        )}
      </View>
      {data === undefined ? (
        <Text style={s.note}>Carregando turnos…</Text>
      ) : data === null ? (
        <>
          <Text style={s.note}>Não foi possível carregar os turnos.</Text>
          <Pressable
            accessibilityRole="button"
            style={s.action}
            onPress={() => setRetry((n) => n + 1)}
          >
            <Text style={s.link}>Tentar novamente</Text>
          </Pressable>
        </>
      ) : (
        <>
          {data.count ? (
            <Details data={data} />
          ) : (
            <Text style={s.note}>Nenhum turno encerrado neste mês.</Text>
          )}
          <Pressable
            accessibilityRole="button"
            style={s.action}
            onPress={() => router.push("/shifts")}
          >
            <Text style={s.link}>
              {data.active
                ? "Ver turno em andamento"
                : data.count
                  ? "Conferir turnos e repasses"
                  : "Registrar turno"}{" "}
              ›
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    marginTop: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderColor: "rgba(255,179,90,0.25)",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 10,
    rowGap: 4,
  },
  details: { gap: 6 },
  column: { flexGrow: 1, gap: 2, maxWidth: "100%" },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
    marginVertical: 4,
  },
  action: { minHeight: 44, justifyContent: "center", maxWidth: "100%" },
  title: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
    paddingVertical: 10,
  },
  note: { color: "#c6c6cc", fontSize: 13, lineHeight: 18, flexShrink: 1 },
  margin: { color: "#70edbd", fontSize: 22, fontWeight: "800", flexShrink: 1 },
  negative: { color: "#ff9999" },
  amount: { color: "#fff", fontSize: 16, fontWeight: "700" },
  orange: { color: "#FFB35A" },
  link: { color: "#FFCA8B", fontSize: 14, fontWeight: "800" },
});
