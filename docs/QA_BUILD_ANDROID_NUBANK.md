# Preparar o Android para validar o candidato

Use esta página para preparar o ambiente. O roteiro funcional único e os resultados esperados ficam no [Gate B](RELEASE_CRITERIA.md#gate-b). A receita original do [PR #12](https://github.com/rafaaelalves/Mototrack/pull/12) corresponde à primeira importação e ao backup v2. A revisão atual inclui os PRs #15 e #16 e o formato v4.

## 1. Identificar a versão

Partir da branch candidata revisada no Gate A. Conferir se o commit é o mesmo do relatório técnico e se não há alterações locais inesperadas. Se algo divergir, reconciliar antes da build. Em uma instalação anterior, anotar a versão e distinguir atualização da variante de teste de instalação nova.

Executar em um clone descartável do commit, sem `android/`, `.expo/` ou `node_modules/`. O prebuild escreve arquivos nativos e pode modificar o manifesto de dependências. Não reutilizar essa pasta para enviar a build. No Bash, com Node 22.24.0 de `.nvmrc`, executar em sequência e interromper se algum comando falhar.

```sh
git status --short --branch
git rev-parse HEAD
node --version
export APP_VARIANT=testing
npm ci
npx expo install --check
npm run doctor
npm run typecheck
npm run test:unit
npm run lint
npm audit --audit-level=critical
npm audit --omit=dev --audit-level=critical
npx expo export --platform android --max-workers 2
test ! -e android
npx expo prebuild --no-install --platform android
node scripts/check-android.cjs
```

`npm run typecheck` reconstrói `.expo/types/router.d.ts` a partir de `app/` antes de executar `tsc --noEmit`. Ao atualizar o Expo Router, validar novamente as APIs internas do gerador. O Doctor 1.21.9 e a EAS CLI 28.3.1 rodam via npx com versões fixas, fora da árvore do app. O Doctor requer rede. Guardar a saída dos dois relatórios de segurança e avaliar os alertas altos mesmo com código de saída zero.

## 2. Confirmar o isolamento

Conferir [eas.json](../eas.json), [app.config.js](../app.config.js) e a configuração efetiva do Expo. A configuração de teste vale somente com `APP_VARIANT=testing`.

```sh
# Bash
APP_VARIANT=testing npx expo config --type public
```

```powershell
# PowerShell, em uma sessão separada que será fechada após a consulta
$env:APP_VARIANT = "testing"
npx expo config --type public
```

| Verificar | Valor exigido para o teste |
|---|---|
| Perfil EAS | `preview-test`, distribuição interna e APK |
| Nome | Mototrack (Teste) |
| Identificador Android | `com.rafah_as9.mototrack.test` |
| Esquema de URL | `mototrack-test` |

O identificador principal é `com.rafah_as9.Mototrack`. Os perfis `preview` e `production` não selecionam a variante isolada. Interromper se o pacote divergir. Nunca desinstalar ou substituir o principal para testar.

## 3. Gerar e instalar quando autorizado

O EAS remoto pode exigir conta, credenciais de assinatura e consumo de cota. Somente com autorização e acesso apropriados, na árvore revisada, executar o comando abaixo. A configuração local por si só não produz APK.

```sh
npm run eas -- build --platform android --profile preview-test
```

Registrar identificador da build, commit e perfil. Verificar o pacote do artefato antes da instalação. Fazer cópias de segurança verificadas fora dos aplicativos antes de atualizar. A variante isolada pode sobrescrever **a instalação de teste anterior** e migrar seu banco. Simular o upgrade com dados sintéticos controlados e usar aparelho ou emulador separado para a instalação limpa.

## 4. Registrar a sessão

Executar o [Gate B](RELEASE_CRITERIA.md#gate-b). Para cada falha, anotar a sequência mínima e o efeito nos totais. Remover identificadores e dados financeiros de qualquer evidência compartilhada. Se a instalação estiver bloqueada, indicar a causa, o commit pendente e quais cenários ainda precisam de aparelho.
