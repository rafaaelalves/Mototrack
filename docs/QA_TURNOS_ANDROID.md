# Uma instalação para testar dezembro e os turnos

Use a branch `feat/phase1-turnos-custos`, que parte de `d0970ae` do [PR #18](https://github.com/rafaaelalves/Mototrack/pull/18). O perfil é `preview-test`, com APK interno e identificador `com.rafah_as9.mototrack.test`. O commit da correção isolada de dezembro ainda não contém Turnos.

## Antes de atualizar

1. No **Mototrack (Teste)** instalado, exporte um backup e confirme que a cópia está legível em uma pasta externa ao app. Guarde esse JSON v4 separado dos novos backups. Registre os totais até novembro e a quantidade de pendências.
2. Use o [procedimento de build](QA_BUILD_ANDROID_NUBANK.md) apenas na branch combinada. Confira o ID no artefato. Se o Android pedir para desinstalar o app existente ou substituir o principal, interrompa a instalação.
3. Atualize a instalação de teste sem limpar os dados. Ao abrir, confira os totais e a fila antes de importar. A migração para v5 não cria turnos antigos. A versão anterior pode recusar o banco atualizado e não lê os novos backups. Restaurar um JSON anterior substitui todos os dados, inclusive turnos.

## 1 · Extrato de dezembro

Abra Configurações → Importar e revisar CSV. Siga a [revisão do par de estorno](QA_BUILD_ANDROID_NUBANK.md#5-identificador-repetido-no-mesmo-csv). Se as linhas 17 e 18 forem uma saída e um estorno integral com os mesmos centavos, confira as datas e escolha **Revisar as duas movimentações**. Nenhuma das duas deve entrar na confirmação em lote. Confira a movimentação original no histórico antes de decidir o que contabilizar. Reimportar o mesmo arquivo e repetir a escolha não deve duplicar dados.

As quantidades do [exemplo sintético](../tests/fixtures/qa-dezembro.csv) só valem em uma base de teste vazia. Nesse exemplo há 15 prontas, com R$ 135,00 de saídas, e duas para revisão. Não use dados fictícios no seu histórico de trabalho.

## 2 · Margem em modo avião

No topo do painel, toque em **Turnos**. Para experimentar sem mexer no extrato, use **Digitar gasto**. Os números abaixo são fictícios e podem ser usados numa base descartável.

1. Adicione uma moto com consumo de 30 km/l, preço de R$ 6 por litro e reserva de R$ 0,15 por km.
2. Em **Registrar turno passado**, escolha uma data e o intervalo das 18h às 22h. Digite 60 km e ganho bruto de R$ 150. Inclua um pedágio de R$ 5, confirme os gastos e abra a prévia.
3. Confira R$ 12 de combustível e R$ 9 de reserva. Descontando também o pedágio, devem sobrar **R$ 124,00**, ou **R$ 31,00/h** e **R$ 2,07/km**. Salve, reinicie e confira o histórico e o extrato financeiro. Nenhuma entrada ou despesa deve ter sido criada pelo turno.
4. Atualize o perfil da moto para R$ 9 por litro. O turno salvo mantém R$ 124. Aplique o novo preço explicitamente no turno. A prévia deve mostrar R$ 118, diferença de −R$ 6. Confira a versão anterior após salvar.
5. Em **Começar agora**, reinicie antes de encerrar. Confira se o turno continua aberto. Experimente 23h até 1h do dia seguinte. A duração deve ser duas horas. Km em branco deixam a estimativa incompleta. Zero km explícito dispensa combustível e reserva e não exibe margem por km. Ganho zero e margem negativa são válidos.

## 3 · Vínculos e recuperação em base descartável

- Substitua o pedágio digitado por uma despesa de mesmo valor já registrada. A margem deve permanecer igual. O mesmo lançamento não pode ser usado em outro turno. Abastecimento e manutenção categorizados devem ficar fora da lista.
- Edite ou exclua a despesa vinculada, ou reverta seu lote de importação. O histórico deve mostrar **Revisar gasto** e manter o cálculo anterior. Confira a diferença antes de aceitar a correção. Remover o vínculo libera o lançamento ativo para outro turno.
- Exporte o JSON v5 e teste a restauração apenas em base descartável. Compare parâmetros, valores, revisões, vínculos, estornos e fila após reiniciar. Não restaure o backup v4 sobre o uso atual para simular esse teste.

Registre commit, build, aparelho, versão do Android e resultado de cada cenário. Guarde dados bancários e backups localmente. O [Gate B](RELEASE_CRITERIA.md#gate-b) continua aberto até validar o aparelho.
