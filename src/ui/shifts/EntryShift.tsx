import { useEffect, useState } from "react";
import { Text, View, Alert } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { loadShifts, saveVehicle } from "@/src/db/shifts";
import { readPayments, type PaymentTarget } from "@/src/db/payments";
import { paidFor } from "@/src/domain/payments";
import {
  Button,
  Editor,
  Profile,
  day,
  time,
  fresh,
  money,
  id,
  s,
  type Data,
} from "./Screen";

type Props = {
  mode: "create" | "link";
  dateISO: string;
  cents: number;
  km: string;
  scroll: (y: number) => void;
  save: (target: PaymentTarget) => void;
};
export function EntryShift(props: Props) {
  const db = useSQLiteContext();
  const [data, update] = useState<Data>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const current = await loadShifts(db);
        const payments = await readPayments(db);
        if (live) update({ ...current, payments });
      } catch {
        if (live) fail(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [db, attempt]);
  if (!data)
    return failed ? (
      <Button
        label="Tentar carregar turnos novamente"
        press={() => {
          fail(false);
          retry(attempt + 1);
        }}
      />
    ) : (
      <Text style={s.body}>Carregando turnos…</Text>
    );
  return <Choose {...props} data={data} reload={() => retry(attempt + 1)} />;
}

function Choose({
  data,
  reload,
  mode,
  dateISO,
  cents,
  km,
  scroll,
  save,
}: Props & { data: Data; reload: () => void }) {
  const db = useSQLiteContext();
  const [selected, select] = useState("");
  const [limit, more] = useState(6);
  const [vehicle] = useState(() => ({
    id: id(),
    name: "",
    priceMilli: null,
    reserveMilli: null,
    consumptionMilli: null,
  }));
  const [draft] = useState(() => {
    const date = new Date(dateISO + "T12:00:00").getTime();
    return {
      ...fresh(data.vehicles[0] ?? vehicle, false),
      localDate: dateISO,
      startAt: date,
      endAt: date,
    };
  });
  if (mode === "create") {
    if (!data.vehicles.length)
      return (
        <Profile
          vehicle={vehicle}
          save={async (v) => {
            try {
              await saveVehicle(db, v);
              reload();
            } catch {
              Alert.alert("Não foi possível salvar o veículo.");
            }
          }}
        />
      );
    return (
      <>
        <Text style={s.body}>
          Confira os horários de trabalho. Se o depósito caiu depois, ajuste a
          data do turno. Usaremos o valor e os km da entrada.
        </Text>
        <Editor
          shift={{ ...draft, vehicle: data.vehicles[0] }}
          existing={false}
          data={data}
          entry={{ cents, km }}
          scroll={scroll}
          remove={() => {}}
          save={(shift) => save({ shift, mode: "create" })}
        />
      </>
    );
  }
  const choices = data.shifts
    .map((shift) => ({
      shift,
      due: (shift.grossCents ?? 0) - paidFor(data.payments, shift.id),
    }))
    .filter((x) => x.shift.endAt === null || x.due > 0)
    .sort(
      (a, b) =>
        Number(b.shift.endAt === null) - Number(a.shift.endAt === null) ||
        Number(b.due === cents) - Number(a.due === cents) ||
        b.shift.startAt - a.shift.startAt,
    );
  const choice = choices.find((x) => x.shift.id === selected);
  return (
    <>
      <Text style={s.body}>
        {choices.length
          ? "Escolha o turno. Valores iguais aparecem primeiro."
          : "Nenhum turno disponível. Confira o ganho bruto em Turnos ou escolha Novo turno."}
      </Text>
      {choices.slice(0, limit).map(({ shift: x, due }) => (
        <Button
          key={x.id}
          primary={x.id === selected}
          label={[
            day(x.localDate),
            time(x.startAt),
            x.platform || x.vehicle.name,
            x.endAt === null ? "Em andamento" : "Falta " + money(due),
          ].join(" · ")}
          press={() => select(x.id)}
        />
      ))}
      {choices.length > limit && (
        <Button label="Mais turnos" press={() => more(limit + 6)} />
      )}
      {choice && (
        <View style={{ gap: 10 }}>
          {choice.shift.endAt === null ? (
            <Editor
              key={choice.shift.id}
              shift={{ ...choice.shift, endAt: Date.now() }}
              existing={false}
              data={data}
              entry={{ cents, km }}
              scroll={scroll}
              remove={() => {}}
              save={(shift) => save({ shift, mode: "close" })}
            />
          ) : cents > choice.due ? (
            <Text style={s.notice}>
              O valor excede o saldo. Para dividir entre turnos, salve só o
              lançamento e abra o detalhe dele no extrato.
            </Text>
          ) : (
            <Button
              primary
              disabled={!cents}
              label={
                "Salvar e vincular " +
                money(cents) +
                " · " +
                day(choice.shift.localDate) +
                " " +
                time(choice.shift.startAt)
              }
              press={() => save(choice.shift.id)}
            />
          )}
        </View>
      )}
    </>
  );
}
