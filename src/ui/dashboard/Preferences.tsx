import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import Storage from "expo-sqlite/kv-store";
import {
  defaults,
  parseDashboard,
  type Dashboard,
} from "../../domain/dashboard";

const key = "mototrack.dashboard.1";
function initial() {
  try {
    return parseDashboard(Storage.getItemSync(key));
  } catch {
    return defaults;
  }
}
const Context = createContext<{
  prefs: Dashboard;
  save: (v: Dashboard) => void;
}>({ prefs: defaults, save: () => {} });
export function DashboardProvider({ children }: { children: ReactNode }) {
  const [prefs, set] = useState(initial);
  const lock = useRef(false);
  async function save(v: Dashboard) {
    if (lock.current) return;
    lock.current = true;
    try {
      await Storage.setItemAsync(key, JSON.stringify(v));
      set(v);
    } catch {
      Alert.alert(
        "Não foi possível salvar a preferência.",
        "Tente novamente. Os lançamentos permanecem iguais.",
      );
    } finally {
      lock.current = false;
    }
  }
  return (
    <Context.Provider value={{ prefs, save }}>{children}</Context.Provider>
  );
}
export const useDashboard = () => useContext(Context);

export function Preferences() {
  const { prefs, save } = useDashboard();
  const personal = prefs.mode === "personal";
  return (
    <View style={s.box}>
      <Text style={s.title}>Meu painel</Text>
      <View style={s.row}>
        {(["delivery", "personal"] as const).map((mode) => (
          <Pressable
            key={mode}
            accessibilityRole="button"
            accessibilityState={{ selected: prefs.mode === mode }}
            onPress={() => save({ ...prefs, mode })}
            style={[s.choice, prefs.mode === mode && s.active]}
          >
            <Text
              style={[
                s.title,
                { fontSize: 15 },
                prefs.mode === mode && { color: "#18132a" },
              ]}
            >
              {mode === "delivery" ? "Entregas" : "Pessoal"}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.note}>
        {personal
          ? "Veja entradas e gastos sem os atalhos de trabalho."
          : "Acompanhe suas finanças e os turnos de entrega."}{" "}
        As duas visões usam os mesmos lançamentos. A escolha fica neste
        aparelho.
      </Text>
      {(
        [
          ["categories", "Categorias do mês"],
          ["chart", "Evolução do mês"],
          ["work", "Resumo dos turnos"],
          ["weekly", "Recebimentos de entregas"],
        ] as const
      ).map(([k, label]) =>
        personal && (k === "weekly" || k === "work") ? null : (
          <View key={k} style={s.row}>
            <Text style={[s.title, { fontSize: 15, flex: 1 }]}>{label}</Text>
            <Switch
              accessibilityLabel={label}
              value={prefs[k]}
              onValueChange={(value) => save({ ...prefs, [k]: value })}
              trackColor={{ true: "#DB8840", false: "#4c475e" }}
            />
          </View>
        ),
      )}
    </View>
  );
}
const s = StyleSheet.create({
  box: {
    backgroundColor: "#191831",
    borderWidth: 1,
    borderColor: "#39384F",
    borderRadius: 20,
    padding: 16,
    gap: 12,
    marginVertical: 10,
  },
  title: { color: "white", fontSize: 19, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  choice: {
    flex: 1,
    borderRadius: 14,
    minHeight: 46,
    backgroundColor: "#313046",
    alignItems: "center",
    justifyContent: "center",
  },
  active: { backgroundColor: "#FFB35A" },
  note: { color: "#C4C1D2", lineHeight: 20, fontSize: 14 },
});
