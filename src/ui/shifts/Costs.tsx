import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ExpenseCategoryOptions } from "@/src/domain/categories";
import type { DirectCost, Expense } from "@/src/domain/shifts";
import { formatBRL, formatDateBR } from "@/src/utils/format";
import { decimal, units } from "./fields";

type Props = {
  costs: DirectCost[];
  onChange: (costs: DirectCost[]) => void;
  expenses: Expense[];
  confirmed: boolean;
  onConfirm: (confirmed: boolean) => void;
  onEditingChange?: (editing: boolean) => void;
};

function Action({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.action, pressed && s.selected]}
    >
      <Text style={s.accent}>{title}</Text>
    </Pressable>
  );
}

function linked(e: Expense): DirectCost {
  return { label: e.title, amountCents: e.amountCents, transactionId: e.id, updatedAt: e.updatedAt };
}

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const pageSize = 5;
const categoryLabel = (e: Expense) =>
  ExpenseCategoryOptions.find((c) => c.key === e.category)?.label ?? "Sem categoria";

function Picker({
  expenses,
  costs,
  choose,
}: {
  expenses: Expense[];
  costs: DirectCost[];
  choose: (expense: Expense) => void;
}) {
  const [query, setQuery] = useState("");
  const [start, setStart] = useState(0);
  const used = new Set(costs.map((c) => c.transactionId));
  const search = normalize(query.trim());
  const matches = expenses.filter(
    (e) =>
      !used.has(e.id) &&
      (!search ||
        normalize(
          [e.title, categoryLabel(e), formatDateBR(e.dateISO), formatBRL(e.amountCents)].join(" "),
        ).includes(search)),
  );
  const end = Math.min(matches.length, start + pageSize);

  return (
    <>
      <Text style={s.note}>Despesas livres no extrato, sem combustível e manutenção.</Text>
      <TextInput
        style={s.input}
        accessibilityLabel="Buscar despesa"
        placeholder="Nome, categoria, data ou valor"
        placeholderTextColor="#aaaabd"
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setStart(0);
        }}
      />
      {!matches.length && <Text style={s.note}>Nenhuma despesa disponível para esta busca.</Text>}
      {matches.slice(start, end).map((e) => (
        <Pressable
          key={e.id}
          accessibilityRole="button"
          onPress={() => choose(e)}
          style={({ pressed }) => [s.item, pressed && s.selected]}
        >
          <Text style={s.bold}>
            {e.title} · R$ {formatBRL(e.amountCents)}
          </Text>
          <Text style={s.note}>
            {formatDateBR(e.dateISO)} · {categoryLabel(e)} · #{e.id}
          </Text>
        </Pressable>
      ))}
      {matches.length > pageSize && (
        <View style={s.row}>
          {start > 0 && <Action title="Anterior" onPress={() => setStart(start - pageSize)} />}
          <Text style={s.note}>
            {start + 1}–{end} de {matches.length}
          </Text>
          {end < matches.length && <Action title="Próxima" onPress={() => setStart(end)} />}
        </View>
      )}
    </>
  );
}

type Editor = { kind: "manual" | "link"; index?: number };

export function Costs({ costs, onChange, expenses, confirmed, onConfirm, onEditingChange }: Props) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const original = editor?.index === undefined ? undefined : costs[editor.index];

  function edit(next: Editor | null) {
    const cost = next?.index === undefined ? undefined : costs[next.index];
    setLabel(cost?.label ?? "");
    setAmount(decimal(cost?.amountCents ?? null, 2));
    setError("");
    setEditor(next);
    onEditingChange?.(!!next);
  }

  function apply(cost: DirectCost, index = editor?.index) {
    onChange(index === undefined ? [...costs, cost] : costs.map((c, i) => (i === index ? cost : c)));
    edit(null);
  }

  function saveManual() {
    if (!label.trim()) return setError("Informe qual foi o gasto.");
    try {
      const amountCents = units(amount, 2, "Valor", 1e12);
      if (!amountCents) return setError("Informe um valor maior que zero.");
      apply({ label: label.trim(), amountCents, transactionId: null, updatedAt: null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confira o valor.");
    }
  }

  function choose(expense: Expense) {
    const next = linked(expense);
    if (!original && !costs.some((c) => c.transactionId === null)) return apply(next);
    const description = original
      ? `Substituir ${original.label} (R$ ${formatBRL(original.amountCents)}) por ${next.label} (R$ ${formatBRL(next.amountCents)})?`
      : `${next.label} (R$ ${formatBRL(next.amountCents)}) será somado aos gastos digitados. Se já digitou esse gasto, cancele e use “Substituir pelo extrato” na linha correspondente.`;
    Alert.alert(original ? "Substituir gasto?" : "É um gasto diferente?", description, [
      { text: "Cancelar", style: "cancel" },
      { text: original ? "Substituir" : "Sim, somar", onPress: () => apply(next) },
    ]);
  }

  return (
    <>
      <Text style={s.heading}>Gastos do turno</Text>
      <Text style={s.note}>
        Inclua pedágio, estacionamento ou outro gasto só deste turno. O extrato permanece igual.
      </Text>
      {editor ? (
        <>
          {original && (
            <Text style={s.bold}>
              {original.label} · R$ {formatBRL(original.amountCents)}
            </Text>
          )}
          {editor.kind === "manual" ? (
            <>
              <TextInput
                style={s.input}
                accessibilityLabel="Descrição do gasto"
                placeholder="Descrição do gasto"
                value={label}
                maxLength={10000}
                onChangeText={setLabel}
                placeholderTextColor="#aaaabd"
              />
              <TextInput
                style={s.input}
                accessibilityLabel="Valor em reais"
                placeholder="Valor em R$"
                value={amount}
                keyboardType="decimal-pad"
                onChangeText={setAmount}
                placeholderTextColor="#aaaabd"
              />
              {!!error && (
                <Text accessibilityRole="alert" style={s.accent}>
                  {error}
                </Text>
              )}
              <Action
                title={original ? "Aplicar alteração" : "Adicionar ao turno"}
                onPress={saveManual}
              />
            </>
          ) : (
            <Picker expenses={expenses} costs={costs} choose={choose} />
          )}
          <Action title="Cancelar" onPress={() => edit(null)} />
        </>
      ) : (
        <>
          {costs.map((c, i) => {
            const manual = c.transactionId === null;
            const current = manual ? undefined : expenses.find((e) => e.id === c.transactionId);
            const stale =
              !manual &&
              (!current ||
                current.updatedAt !== c.updatedAt ||
                current.amountCents !== c.amountCents ||
                current.title !== c.label);
            return (
              <View key={i} style={s.item}>
                <Text style={s.bold}>
                  {c.label} · R$ {formatBRL(c.amountCents)}
                </Text>
                <Text style={s.note}>{manual ? "Só no turno" : `Extrato #${c.transactionId}`}</Text>
                {stale && (
                  <Text style={s.accent}>
                    Revisar gasto ·{" "}
                    {current
                      ? `Agora no extrato: ${current.title} · R$ ${formatBRL(current.amountCents)}`
                      : "Lançamento indisponível"}
                  </Text>
                )}
                <View style={s.row}>
                  {stale && current && (
                    <Action title="Atualizar pelo extrato" onPress={() => apply(linked(current), i)} />
                  )}
                  {manual ? (
                    <Action title="Editar" onPress={() => edit({ kind: "manual", index: i })} />
                  ) : (
                    <Action
                      title="Manter só no turno"
                      onPress={() => apply({ ...c, transactionId: null, updatedAt: null }, i)}
                    />
                  )}
                  <Action
                    title={manual ? "Substituir pelo extrato" : "Trocar vínculo"}
                    onPress={() => edit({ kind: "link", index: i })}
                  />
                  <Action title="Retirar" onPress={() => onChange(costs.filter((_, j) => j !== i))} />
                </View>
              </View>
            );
          })}
          <View style={s.row}>
            <Action title="Digitar gasto" onPress={() => edit({ kind: "manual" })} />
            <Action title="Vincular do extrato" onPress={() => edit({ kind: "link" })} />
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: confirmed }}
            onPress={() => onConfirm(!confirmed)}
            style={[s.check, confirmed && s.selected]}
          >
            <Text style={s.accent}>{confirmed ? "✓" : "○"}</Text>
            <Text style={[s.bold, s.expand]}>
              {costs.length
                ? "Confirmo que os gastos são só deste turno e não incluem combustível, manutenção ou custos fixos."
                : "Sem outros gastos neste turno"}
            </Text>
          </Pressable>
        </>
      )}
    </>
  );
}

const s = StyleSheet.create({
  heading: { color: "#fff", fontSize: 18, fontWeight: "bold" },
  note: { color: "#c5c6d9", fontSize: 14, lineHeight: 20 },
  bold: { color: "#fff", fontSize: 15, fontWeight: "700" },
  accent: { color: "#FFB35A", fontSize: 14, fontWeight: "700" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  item: { padding: 10, gap: 5, borderRadius: 12, backgroundColor: "#ffffff0b" },
  input: { padding: 12, fontSize: 16, color: "#fff", borderRadius: 10, backgroundColor: "#ffffff14" },
  action: {
    minHeight: 44,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#ffb35a10",
  },
  check: {
    padding: 12,
    minHeight: 48,
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    borderWidth: 1,
    borderColor: "#ffffff42",
    borderRadius: 12,
  },
  selected: { backgroundColor: "#ffb35a22", borderColor: "#ffb35a" },
  expand: { flex: 1 },
});
