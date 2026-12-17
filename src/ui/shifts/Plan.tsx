import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  planHistory,
  scenario,
  roundCents,
  type PlanRow,
} from "../../domain/shiftPlan";
import { decimal, units } from "./fields";
import { s, Button, Field, money } from "./Screen";

function Results({
  rates,
  hours,
  goal,
}: {
  rates: number[];
  hours: string;
  goal: string;
}) {
  let available, target;
  try {
    available = units(hours, 2, "Tempo disponível");
    target = units(goal, 2, "Meta", 1e12);
  } catch (error) {
    return (
      <Text style={s.notice}>
        {error instanceof Error ? error.message : "Confira os valores."}
      </Text>
    );
  }
  if (!available || target === 0)
    return (
      <Text style={s.body}>
        Informe horas positivas (ex. 1,5 para 1h30). Se definir uma meta, use um
        valor positivo.
      </Text>
    );
  const names = ["Conservador", "Base", "Favorável"];
  return (
    <>
      {rates.map((rate, i) => {
        const { estimate, required, missing } = scenario(
          rate,
          available,
          target,
        );
        if (
          !Number.isSafeInteger(estimate) ||
          (required !== null && !Number.isSafeInteger(required)) ||
          (missing !== null && !Number.isSafeInteger(missing))
        )
          return (
            <Text style={s.notice} key={names[i]}>
              {names[i]} · Valores fora do limite. Confira a duração dos turnos
              e a meta.
            </Text>
          );
        return (
          <View key={names[i]}>
            <Text style={s.bold}>
              {names[i]} · {money(estimate)}
            </Text>
            <Text style={s.body}>{money(roundCents(rate))}/h</Text>
            {target !== null && (
              <Text style={s.body}>
                {required === null
                  ? "A meta é inviável com margem por hora nula ou negativa."
                  : `Tempo para a meta · ${decimal(required, 2)} h. ${missing ? "Faltam " + money(missing) + "." : "A meta cabe nas horas disponíveis."}`}
              </Text>
            )}
          </View>
        );
      })}
    </>
  );
}

export function Plan({
  rows,
  todayISO,
}: {
  rows: PlanRow[];
  todayISO: string;
}) {
  const [open, setOpen] = useState(false);
  const [hours, setHours] = useState("");
  const [goal, setGoal] = useState("");
  const history = useMemo(
    () => (open ? planHistory(rows, todayISO) : null),
    [rows, todayISO, open],
  );
  const test = history?.validation;
  return (
    <View style={s.card}>
      <Button
        label={open ? "Recolher planejamento" : "Planejar margem futura"}
        press={() => setOpen(!open)}
      />
      {history && (
        <>
          <Text style={s.bold}>
            {history.valid} de {history.total} turnos válidos em {history.days}{" "}
            dias no período escolhido
          </Text>
          <Text style={s.body}>
            Para simular, precisamos de 6 turnos válidos em pelo menos 3 dias,
            com margem calculável e sem pendências em 80% ou mais dos turnos
            selecionados.
          </Text>
          {history.rates && (
            <>
              <Field
                label="Horas disponíveis daqui em diante"
                value={hours}
                set={setHours}
              />
              <Field
                label="Meta de margem futura (R$, opcional)"
                value={goal}
                set={setGoal}
              />
              <Results rates={history.rates} hours={hours} goal={goal} />
              <Text style={s.body}>
                Dividimos a margem de cada dia pelas horas trabalhadas naquele
                dia. Os cenários usam os percentis 25, 50 (mediana) e 75 dessas
                taxas. A margem pode ficar fora dessa faixa. A simulação não
                altera o caixa.
              </Text>
            </>
          )}
          <Text style={s.bold}>Conferência em mês encerrado</Text>
          {test ? (
            <Text style={s.body}>
              {test.month.split("-").reverse().join("/")} · {test.valid} de{" "}
              {test.total} turnos válidos ·{" "}
              {decimal(Math.round(test.elapsedMs / 36000), 2)} h trabalhadas.
              {"\n"}
              Base estimada com a mediana anterior ao mês e as horas válidas do
              mês · {money(test.estimated)}. Margem registrada ·{" "}
              {money(test.actual)}.{"\n"}
              Erro (estimada menos registrada) · {test.error > 0 ? "+" : ""}
              {money(test.error)}.
            </Text>
          ) : (
            <Text style={s.body}>
              Nenhum mês encerrado com pelo menos 80% de turnos válidos e
              histórico anterior suficiente nesta seleção. Tente ampliar o
              período.
            </Text>
          )}
        </>
      )}
    </View>
  );
}
