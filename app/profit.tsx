import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState, useCallback, useMemo, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { loadShifts } from "@/src/db/shifts";
import {
  reportRows,
  summarize,
  compare,
  periodRange,
  moveMonth,
  dimensions,
  type Period,
  type Dimension,
  type Metric,
  type ReportRow,
} from "@/src/domain/profit";
import { Button, s, money, day, time } from "@/src/ui/shifts/Screen";
import { Plan } from "@/src/ui/shifts/Plan";
import { localDay, decimal } from "@/src/ui/shifts/fields";
import { monthLabelPT } from "@/src/utils/format";

type Data = {
  rows: ReportRow[];
  vehicles: { id: string; name: string }[];
  today: string;
};
const red = "#ff9999",
  mint = "#70edbd";
function duration(ms: number) {
  const minutes = Math.floor(ms / 60000);
  return minutes
    ? Math.floor(minutes / 60) +
        "h " +
        String(minutes % 60).padStart(2, "0") +
        "min"
    : "< 1 min";
}
function Choice({
  label,
  active,
  press,
}: {
  label: string;
  active: boolean;
  press: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={press}
      style={({ pressed }) => [
        styles.chip,
        active && styles.active,
        pressed && { opacity: 0.65 },
      ]}
    >
      <Text style={[s.bold, active && { color: "#141327" }]}>{label}</Text>
    </Pressable>
  );
}
function List({ rows }: { rows: ReportRow[] }) {
  const router = useRouter();
  const [n, more] = useState(8);
  return (
    <>
      {rows.slice(0, n).map(({ shift: x, reason, margin, elapsedMs }) => (
        <Pressable
          key={x.id}
          style={({ pressed }) => [styles.detail, pressed && { opacity: 0.65 }]}
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: "/shifts", params: { editId: x.id } })
          }
        >
          <View style={styles.split}>
            <Text style={s.bold}>
              {day(x.localDate)} · {time(x.startAt)}
            </Text>
            <Text
              style={[
                s.bold,
                {
                  color: margin === null ? "#FFB35A" : margin < 0 ? red : mint,
                },
              ]}
            >
              {margin === null ? "Revisar" : money(margin)} ›
            </Text>
          </View>
          <Text style={s.body}>
            {[
              x.vehicle.name,
              x.platform,
              x.region,
              x.station,
              duration(elapsedMs),
              x.distanceMeters === null
                ? "km pendentes"
                : decimal(x.distanceMeters, 3) + " km",
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {reason && <Text style={s.notice}>{reason}</Text>}
        </Pressable>
      ))}
      {rows.length > n && (
        <Button label="Ver mais turnos" press={() => more(n + 8)} />
      )}
    </>
  );
}

function Overview({ rows }: { rows: ReportRow[] }) {
  const [detail, show] = useState(false);
  const [pending, open] = useState(false);
  const a = summarize(rows),
    p = a.parts;
  return (
    <View style={s.card}>
      <Text style={s.body}>
        MARGEM ESTIMADA · {a.valid} DE {a.count} TURNOS
      </Text>
      <Text style={[s.total, (a.margin ?? 0) < 0 && { color: red }]}>
        {a.margin === null ? "Dados pendentes" : money(a.margin)}
      </Text>
      {a.valid > 0 && (
        <>
          <View style={styles.split}>
            <View>
              <Text style={s.body}>Por hora</Text>
              <Text style={s.title}>{money(a.perHour)}</Text>
            </View>
            <View>
              <Text style={s.body}>Por km</Text>
              <Text style={s.title}>{money(a.perKm)}</Text>
            </View>
          </View>
          <Text style={s.body}>
            {duration(a.duration)} · {decimal(a.meters, 3)} km de trabalho
          </Text>
          {a.withKm !== a.valid && (
            <Text style={s.body}>
              Só os {a.withKm} turnos com deslocamento entram no valor por km.
            </Text>
          )}
          <Button
            label={detail ? "Ocultar cálculo" : "Como chegamos à margem?"}
            press={() => show(!detail)}
          />
          {detail && (
            <>
              <Text style={s.body}>
                Bruto {money(a.gross)} menos {money(a.gross! - a.margin!)} de
                combustível estimado, reserva e gastos específicos. Usa os
                valores salvos nos turnos e inclui a espera no tempo trabalhado.
              </Text>
              <Text style={s.body}>
                Os custos fixos ficam fora. O mês considera o início do turno,
                independentemente da data do repasse. As taxas dividem a soma
                das margens pelas horas ou pelos km correspondentes.
              </Text>
              <Text style={s.bold}>
                Trajetos detalhados · {p.count} de {a.valid}
              </Text>
              {!!p.count && (
                <Text style={s.body}>
                  Ida e volta · {decimal(p.commute, 3)} km{"\n"}Retorno vazio ·{" "}
                  {decimal(p.empty, 3)} km{"\n"}Outros km de trabalho ·{" "}
                  {decimal(p.remaining, 3)} km{"\n"}Uso pessoal fora do cálculo
                  · {decimal(p.personal, 3)} km
                </Text>
              )}
            </>
          )}
        </>
      )}
      {a.count > a.valid && (
        <>
          <Text style={s.notice}>
            A margem considera apenas turnos completos, sem conflito de horário
            ou gasto em revisão.
          </Text>
          <Button
            label={
              pending
                ? "Ocultar pendências"
                : "Revisar turnos fora do cálculo (" + (a.count - a.valid) + ")"
            }
            press={() => open(!pending)}
          />
          {pending && <List rows={rows.filter((x) => x.margin === null)} />}
        </>
      )}
    </View>
  );
}

function Comparison({ rows }: { rows: ReportRow[] }) {
  const [key, select] = useState<Dimension>("platform");
  const [metric, setMetric] = useState<Metric>("perHour");
  const [selected, expand] = useState<string | null>(null);
  const [limit, more] = useState(8);
  const groups = useMemo(() => compare(rows, key, metric), [rows, key, metric]);
  const signed = groups.some((g) => g.value !== null && g.value < 0);
  const max = groups.reduce((m, g) => Math.max(m, Math.abs(g.value ?? 0)), 1);
  const count = groups.filter((g) => g.value !== null).length;
  return (
    <View style={s.card}>
      <Text style={s.title}>Comparar turnos</Text>
      <View style={s.row}>
        {(Object.keys(dimensions) as Dimension[]).map((k) => (
          <Choice
            key={k}
            label={dimensions[k]}
            active={key === k}
            press={() => {
              select(k);
              expand(null);
              more(8);
            }}
          />
        ))}
      </View>
      {key === "hour" && (
        <Text style={s.body}>
          Pelo início do turno · madrugada 0–6h, manhã 6–12h, tarde 12–18h e
          noite 18–24h. Para registros antigos usamos o fuso atual quando o dia
          coincide.
        </Text>
      )}
      <View style={s.row}>
        {(["perHour", "perKm"] as const).map((m) => (
          <Choice
            key={m}
            active={m === metric}
            label={m === "perHour" ? "R$ por hora" : "R$ por km"}
            press={() => setMetric(m)}
          />
        ))}
      </View>
      <Text style={s.body}>
        Cada grupo precisa de 3 turnos válidos e 80% de cobertura.
        {metric === "perKm"
          ? " Turnos com zero km ficam fora desta taxa."
          : ""}{" "}
        Toque para ver os registros.
      </Text>
      {count < 2 && (
        <Text style={s.notice}>
          Ainda faltam dados para comparar dois grupos.
        </Text>
      )}
      {groups.slice(0, limit).map((g) => (
        <View key={g.id} style={styles.detail}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: g.id === selected }}
            onPress={() => expand(g.id === selected ? null : g.id)}
            style={{ gap: 6 }}
          >
            <View style={styles.split}>
              <Text style={[s.bold, { flexShrink: 1 }]}>{g.label}</Text>
              <Text style={[s.bold, (g.value ?? 0) < 0 && { color: red }]}>
                {money(g.value)} {selected === g.id ? "−" : "+"}
              </Text>
            </View>
            {g.value !== null && count >= 2 && (
              <View style={styles.track}>
                {signed && (
                  <View
                    style={{
                      position: "absolute",
                      left: "50%",
                      height: 11,
                      top: -2,
                      width: 1,
                      backgroundColor: "#fff",
                    }}
                  />
                )}
                <View
                  style={{
                    position: "absolute",
                    left: signed
                      ? `${g.value < 0 ? 50 - (50 * Math.abs(g.value)) / max : 50}%`
                      : 0,
                    height: 7,
                    width: `${((signed ? 50 : 100) * Math.abs(g.value)) / max}%`,
                    backgroundColor: g.value < 0 ? red : mint,
                    borderRadius: 7,
                  }}
                />
              </View>
            )}
            <Text style={s.body}>
              {g.eligible} de {g.rows.length} válidos
              {!g.id
                ? " · Campo ausente"
                : g.value === null
                  ? " · Amostra insuficiente"
                  : ""}
            </Text>
          </Pressable>
          {selected === g.id && <List rows={g.rows} />}
        </View>
      ))}
      {groups.length > limit && (
        <Button label="Ver mais grupos" press={() => more(limit + 8)} />
      )}
    </View>
  );
}

function Report({ data, initial }: { data: Data; initial?: string }) {
  const current = data.today.slice(0, 7);
  const start =
    initial && /^\d{4}-(0[1-9]|1[0-2])$/.test(initial) && initial <= current
      ? initial
      : undefined;
  const [month, setMonth] = useState(start ?? current);
  const [period, setPeriod] = useState<Period>(start ? "month" : "90");
  const [vehicle, choose] = useState("");
  const [history, toggle] = useState(false);
  const range = periodRange(period, month, data.today);
  const rows = useMemo(
    () =>
      data.rows.filter(
        (r) =>
          r.date >= range.start &&
          r.date <= range.end &&
          (!vehicle || r.shift.vehicle.id === vehicle),
      ),
    [range.start, range.end, vehicle, data],
  );
  const safe = useMemo(
    () =>
      Number.isSafeInteger(
        rows.reduce(
          (n, r) =>
            n +
            Math.abs(r.margin ?? 0) +
            (r.margin !== null ? (r.shift.grossCents ?? 0) : 0),
          0,
        ),
      ),
    [rows],
  );
  const [year, m] = month.split("-").map(Number);
  return (
    <KeyboardAwareScrollView
      enableOnAndroid
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 14, paddingBottom: 48 }}
    >
      <View style={s.row}>
        {(["month", "90", "all"] as const).map((p) => (
          <Choice
            key={p}
            label={p === "month" ? "Mês" : p === "90" ? "90 dias" : "Tudo"}
            active={period === p}
            press={() => setPeriod(p)}
          />
        ))}
      </View>
      {period === "month" ? (
        <View style={styles.split}>
          <Button
            label="‹ Anterior"
            disabled={month <= "0001-01"}
            press={() => setMonth(moveMonth(month, -1))}
          />
          <Text style={s.bold}>{monthLabelPT({ year, month: m })}</Text>
          <Button
            label="Próximo ›"
            disabled={month >= current}
            press={() => setMonth(moveMonth(month, 1))}
          />
        </View>
      ) : (
        <Text style={s.body}>
          {range.start ? day(range.start) + " a " : "Histórico até "}
          {day(range.end)}
        </Text>
      )}
      {data.vehicles.length > 1 && (
        <View style={s.row}>
          <Choice
            label="Todas as motos"
            active={!vehicle}
            press={() => choose("")}
          />
          {data.vehicles.map((v) => (
            <Choice
              key={v.id}
              label={v.name}
              active={v.id === vehicle}
              press={() => choose(v.id)}
            />
          ))}
        </View>
      )}
      {!safe ? (
        <Text style={s.notice}>
          Totais acima do limite. Escolha um período menor ou confira os valores
          em Turnos.
        </Text>
      ) : !rows.length ? (
        <View style={s.card}>
          <Text style={s.title}>Sem turnos encerrados neste período</Text>
          <Text style={s.body}>
            Confira outro período ou registre um turno em Turnos. O cálculo usa
            a data de início e exclui turnos em andamento ou futuros.
          </Text>
        </View>
      ) : (
        <>
          <Overview rows={rows} />
          <Plan rows={rows} todayISO={data.today} />
          <Comparison rows={rows} />
          <Button
            label={
              history
                ? "Ocultar registros"
                : "Ver os " + rows.length + " turnos do período"
            }
            press={() => toggle(!history)}
          />
          {history && (
            <View style={s.card}>
              <List rows={rows} />
            </View>
          )}
        </>
      )}
    </KeyboardAwareScrollView>
  );
}
export default function Profit() {
  const router = useRouter(),
    db = useSQLiteContext();
  const { month } = useLocalSearchParams<{ month?: string }>();
  const [data, update] = useState<Data | null>(null);
  const [error, fail] = useState(false);
  const request = useRef(0);
  const reload = useCallback(async () => {
    const token = ++request.current;
    fail(false);
    try {
      const { shifts, vehicles, expenses } = await loadShifts(db);
      if (token !== request.current) return;
      const now = Date.now();
      update({
        rows: reportRows(shifts, expenses, now),
        vehicles,
        today: localDay(new Date(now)),
      });
    } catch {
      if (token === request.current) {
        update(null);
        fail(true);
      }
    }
  }, [db]);
  useFocusEffect(
    useCallback(() => {
      void reload();
      return () => {
        request.current++;
      };
    }, [reload]),
  );
  return (
    <SafeAreaView style={{ flex: 1, paddingHorizontal: 16 }}>
      <View style={[s.row, { alignItems: "center", marginVertical: 12 }]}>
        <Button
          label="‹ Voltar"
          press={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/");
          }}
        />
        <Text accessibilityRole="header" style={s.title}>
          Rentabilidade
        </Text>
      </View>
      {data ? (
        <Report data={data} initial={month} />
      ) : error ? (
        <Button label="Tentar carregar turnos novamente" press={reload} />
      ) : (
        <Text style={s.body}>Carregando turnos…</Text>
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  chip: {
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#59596c",
    backgroundColor: "#1b1b30",
    minHeight: 44,
    justifyContent: "center",
    maxWidth: "100%",
  },
  active: { backgroundColor: "#ffb35a", borderColor: "#ffb35a" },
  split: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  detail: {
    borderTopColor: "#39394e",
    borderTopWidth: 1,
    paddingVertical: 12,
    gap: 6,
  },
  track: { height: 7, borderRadius: 7, backgroundColor: "#38384f" },
});
