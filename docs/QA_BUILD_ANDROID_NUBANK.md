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

## 5. Identificador repetido no mesmo CSV

A mensagem “Identificador repetido com dados diferentes na linha 18” do APK anterior ocorre **antes da consulta ao banco**. O arquivo contém ao menos duas linhas com o mesmo ID e dados interpretados diferentes. Isso não identifica qual operação é legítima. Não edite IDs, nem apague o histórico ou restaure outro backup para contornar essa mensagem.

### Usar o APK anterior sem enviar dados bancários

Na pasta do projeto atualizado, com Node 22.24.0, execute localmente. Substitua o caminho pelo arquivo original em uma pasta privada fora do Git. O comando não requer rede nem instalação de pacotes.

```sh
node --experimental-strip-types scripts/separar-extrato.mjs "CAMINHO/dezembro.csv"
```

O utilitário informa os números das linhas de cada grupo. Cria ao lado do original uma cópia `dezembro-sem-conflitos.csv` para a revisão normal. Todas as versões divergentes, inclusive a primeira, ficam de fora. A cópia contém dados bancários e deve permanecer privada. Se não houver conflito ou não restarem movimentos, nenhuma cópia será gerada. O utilitário não acessa o banco do app. Confira separadamente no original as linhas indicadas e compare com o histórico antes de lançar algo manualmente.

### Validar a correção em um APK atualizado

Em base de teste vazia, use [o exemplo fictício de dezembro](../tests/fixtures/qa-dezembro.csv). Ele simula uma saída na linha 17 e o estorno integral na linha 18.

1. Selecionar o arquivo. Conferir saída e entrada de R$ 20 nas linhas 17 e 18. Cancelar. Nenhum lote novo.
2. Selecionar novamente, escolher **Revisar as duas movimentações** e continuar. Esperar 17 pendências, 15 prontas (saídas de R$ 135,00) e duas sugestões de não contabilizar. Nenhum lançamento automático.
3. Conferir as duas linhas. Se nenhuma foi contabilizada e ambas se anulam, marcar **Outro movimento sem impacto financeiro** em cada uma. Conferir as duas no histórico. Se uma saída já estiver lançada, revisar o histórico antes de decidir. Ignorar apenas o estorno não desfaz a saída.
4. Reimportar e escolher o mesmo par. Esperar zero novas. Exportar v4, restaurar no APK atualizado em ambiente de teste, reabrir e repetir.

A opção de par exige exatamente duas versões do mesmo identificador, uma saída e uma entrada explicitamente descrita como estorno, de mesmo valor e data igual ou posterior à saída. Para outros conflitos, escolher uma única versão ou deixar o grupo de fora. Estornos parciais, múltiplos e divergências com o histórico exigem conferência. Guarde o CSV original. Linhas deixadas de fora não são gravadas na fila.

**Compatibilidade**. Antes da atualização, guardar o backup do APK anterior fora do app. O aplicativo atualizado lê os formatos anteriores. Para restaurar um backup que já inclua o novo par, usar a versão atualizada, pois a anterior não reconhece o sufixo interno do estorno.
