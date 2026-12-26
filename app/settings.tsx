import {Preferences} from "@/src/ui/dashboard/Preferences";
// app/settings.tsx
import {
  exportBackup, importBackupFromFile, listRecoveryBackups,
  restoreBackupFile, shareRecoveryBackup,
} from "@/src/services/backupFile";
import type { File } from "expo-file-system";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { GearSix, X } from "phosphor-react-native";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

export default function Settings() {
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [copies, setCopies] = useState<File[] | null>(null);

  function toggleCopies() {
    try {
      setCopies(copies === null ? listRecoveryBackups() : null);
    } catch (error) {
      Alert.alert("Cópias indisponíveis", error instanceof Error ? error.message : "Tente novamente.");
    }
  }

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <GearSix size={22} weight="duotone" color="rgba(255,255,255,0.9)" />
          <Text style={styles.title}>Configurações</Text>
        </View>

        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <X size={20} weight="bold" color="rgba(255,255,255,0.9)" />
        </Pressable>
      </View>

      <ScrollView>
        <Preferences/>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Backup local</Text>
          <Text style={styles.sectionSubtitle}>
            Exporte um arquivo .json com todos seus lançamentos ou importe um
            backup existente.
          </Text>

          <Pressable style={styles.primaryBtn} onPress={() => exportBackup(db)}>
            <Text style={styles.primaryBtnText}>Exportar backup</Text>
          </Pressable>

          <Pressable
            style={styles.secondaryBtn}
            onPress={() => importBackupFromFile(db)}
          >
            <Text style={styles.secondaryBtnText}>Importar backup</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={toggleCopies}>
            <Text style={styles.secondaryBtnText}>
              {copies === null ? "Consultar cópias de recuperação" : "Ocultar cópias de recuperação"}
            </Text>
          </Pressable>
          {copies?.length === 0 && <Text style={styles.sectionSubtitle}>Nenhuma cópia local encontrada.</Text>}
          {copies?.map((file) => (
            <View key={file.uri}>
              <Text style={styles.sectionSubtitle}>{file.name}</Text>
              <Pressable style={styles.secondaryBtn} onPress={() => restoreBackupFile(db, file)}>
                <Text style={styles.secondaryBtnText}>Restaurar esta cópia</Text>
              </Pressable>
              <Pressable style={styles.secondaryBtn} onPress={() => shareRecoveryBackup(file)}>
                <Text style={styles.secondaryBtnText}>Compartilhar esta cópia</Text>
              </Pressable>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Importar extrato Nubank</Text>
          <Text style={styles.sectionSubtitle}>
            Leia o CSV da conta Nubank, detecte movimentações repetidas e
            classifique com calma antes de adicionar ao Mototrack.
            O arquivo do cartão usa outro formato e ainda não é suportado.
          </Text>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => router.push("/import/nubank")}
          >
            <Text style={styles.secondaryBtnText}>Importar e revisar CSV</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sincronização em nuvem</Text>
          <Text style={styles.sectionSubtitle}>
            Em versões futuras, você poderá conectar sua conta (como Google Drive)
            para salvar o backup automaticamente na nuvem.
          </Text>
          <View style={styles.disabledBox}>
            <Text style={styles.disabledText}>Em breve</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Mototrack • v0.2 (dev)</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "rgba(10,10,26,1)",
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "rgba(255,255,255,0.95)",
  },
  iconBtn: {
    padding: 8,
  },
  section: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "rgba(255,255,255,0.9)",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    marginBottom: 12,
  },
  primaryBtn: {
    backgroundColor: "#28a745",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 8,
  },
  primaryBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },
  secondaryBtn: {
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  secondaryBtnText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 14,
    fontWeight: "500",
  },
  disabledBox: {
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    backgroundColor: "rgba(255,255,255,0.02)",
    alignItems: "center",
  },
  disabledText: {
    color: "rgba(255,255,255,0.4)",
    fontSize: 13,
  },
  footer: {
    marginTop: "auto",
    padding: 16,
    alignItems: "center",
  },
  footerText: {
    fontSize: 12,
    color: "rgba(255,255,255,0.5)",
  },
});
