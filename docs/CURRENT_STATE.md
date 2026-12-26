# Estado do Mototrack

**[Fase 3 em revisão](QA_PAINEL.md)** · `feat/phase3-painel` parte do [PR #22](https://github.com/rafaaelalves/Mototrack/pull/22) em 369267c. O teste anterior confirmou um turno vinculado a uma entrada. Comparações e simulações continuam em avaliação. Esta etapa acrescenta painel configurável, categorias pessoais, detalhamento do mês e resumo dos abastecimentos. O medidor foi retirado do formulário, histórico e texto selecionável. Leituras legadas continuam preservadas na edição e no backup. Banco e backup v7 mantidos. Preferências de exibição ficam no aparelho.

Checkout descartável com Node 22 e SDK 54 passou em npm ci, expo install --check, Doctor 18/18, rotas, TypeScript, 202 testes, lint sem avisos, export Android e prebuild sem instalação. Expo e Gradle confirmaram `com.rafah_as9.mototrack.test`. Pendente testar em aparelho.

Sem mudanças de dependências. npm audit encontrou 26 alertas, 21 com --omit=dev, nove altos e nenhum crítico nos dois recortes. O mapa Android inclui @react-navigation/core, expo-router, query-string e decode-uri-component na cadeia de decodificação de URLs. Revisar versões compatíveis e entradas externas antes de distribuição ampla. Presença no mapa não comprova exploração. css-select, domutils, image-size, postcss e tar ficaram fora do JS exportado e exigem atenção nas ferramentas e na cadeia de build.

**[Fase 2 em validação](QA_RENTABILIDADE.md)** · A branch `feat/phase2-rentabilidade` parte do [PR #21](https://github.com/rafaaelalves/Mototrack/pull/21) em 8bdf602. Inclui relatório por mês, 90 dias ou histórico completo, filtro por veículo, correção de pendências e simulação de metas com conferência retrospectiva. Região, hora de início e trajetos são campos opcionais do turno. Banco e JSON continuam na v7. A simulação é temporária e o relatório só altera os dados ao confirmar uma edição.

Validação local em checkout descartável com Node 22 e SDK 54. Instalação limpa, versões Expo, Doctor 18/18, rotas, tipos, 184 testes, bundle e prebuild passaram. Expo e Gradle confirmaram `com.rafah_as9.mototrack.test`. O exemplo do roteiro passou em UTC e America/Sao_Paulo. Lint com três avisos anteriores e zero erros. O teste em aparelho e o acompanhamento do erro com dados de trabalho seguem pendentes.

A auditoria manteve os 38 alertas da fase anterior, 33 omitindo dev, sete altos e nenhum crítico em ambos os recortes. A conferência do mapa do bundle manteve a mesma divisão registrada em 1C. Não houve alteração de dependências.

**[Fase 1C em validação](QA_VEICULO.md)** · A branch `feat/phase1-veiculo` parte do [PR #20](https://github.com/rafaaelalves/Mototrack/pull/20) em ad72b88. O proprietário relatou resultado positivo no uso inicial da fase anterior. O diário separa medições da moto e lançamentos de caixa. A sugestão de consumo cobre os ciclos completos desde o último reinício. O preço vem do abastecimento mais recente. A reserva usa o último serviço de cada nome com intervalo em km. A confirmação atualiza só o parâmetro escolhido. SQLite e JSON v7 leem os formatos anteriores.

Verificação local da Fase 1C com Node 22 e Expo SDK 54 em instalação limpa. Doctor 18/18, versões, tipos, 166 testes, bundle e prebuild Android passaram. Lint com três avisos preexistentes e zero erros. Expo e Gradle confirmaram `com.rafah_as9.mototrack.test`. O teste no aparelho continua pendente.

O lockfile permaneceu igual. A auditoria apontou 38 alertas, 33 omitindo dependências de desenvolvimento. Ambos os recortes têm sete altos e nenhum crítico. O mapa do bundle Android contém @react-navigation/core, expo-router, query-string e decode-uri-component. A presença desses pacotes exige avaliar as rotas e entradas alcançáveis. Tar, postcss e image-size ficaram fora do mapa JavaScript Android e continuam relevantes para a cadeia de build.

**[Fase 1B em validação](QA_REPASSES.md)** · `feat/phase1-repasses` parte de `bb93517` do PR #19. O proprietário relatou boa experiência com o início do turno e dúvidas sobre consumo e reserva. Mantivemos o atalho, incluímos exemplos e permitimos criar ou associar turnos pelo lançamento. SQLite e JSON v6 preservam parcelas entre meses. O fluxo usual confirmado é uma entrada por turno. O cadastro manual permite salvar a entrada junto com um turno novo, encerrar o ativo ou selecionar um encerrado. O valor pendente é o bruto menos os vínculos confirmados. Os dados antigos começam sem vínculos. O relato de uso de 1A não comprova o aceite de 1B nem a reimportação de dezembro.

Validação local da Fase 1B com Node 22 e SDK 54 em variante de teste. Instalação limpa, versões Expo, Doctor 18/18, tipos, 148 testes, bundle e prebuild Android aprovados. Identificador confirmado `com.rafah_as9.mototrack.test`. Lint com três avisos existentes e zero erros. Auditoria completa com 35 alertas, 30 omitindo dev, sete altos e nenhum crítico em ambos os recortes. Dependências inalteradas. A lista sem dev também inclui ferramentas de build. Falta testar no aparelho.

**[Teste conjunto de dezembro e turnos](QA_TURNOS_ANDROID.md)** · A candidata combinada inclui o [PR #18](https://github.com/rafaaelalves/Mototrack/pull/18) até d0970ae e a primeira entrega de turnos. SQLite e backup v5 leem os formatos anteriores. O histórico de turnos é independente do caixa. O QA em aparelho segue pendente.

**Candidata do PR #18** · Consulte a [correção do prebuild](#correção-do-prebuild-android) e o [procedimento de teste](QA_BUILD_ANDROID_NUBANK.md) antes de gerar outro APK.

**Base analisada** — [`docs/codex-handoff` em af7fd45](https://github.com/rafaaelalves/Mototrack/tree/af7fd45a9db0e27b2e2bd8b8b555a6244fa0212c). O candidato continua em revisão. A sequência de correções está no [roadmap](ROADMAP.md), o aceite está nos [critérios de entrega](RELEASE_CRITERIA.md) e a próxima execução está no [brief de consolidação](CODEX_HANDOFF.md).

## Como chegamos aqui

| Período | Evolução | Situação no Git |
|---|---|---|
| Nov/2025 a jan/2026 | Projeto inicial, lançamentos SQLite, estatísticas, detalhe, backup, configurações e refino de cadastro | Histórico inicial e [#1](https://github.com/rafaaelalves/Mototrack/pull/1) em `master` |
| Jan a mai/2026 | Filtros, categorias, dashboard, extrato separado e gráficos semanal e mensal | [#2](https://github.com/rafaaelalves/Mototrack/pull/2) e [#3](https://github.com/rafaaelalves/Mototrack/pull/3) em `master`. [#4](https://github.com/rafaaelalves/Mototrack/pull/4) trouxe `master` para `develop` |
| Jun a ago/2026 | Gráfico por categoria, revisão do painel, tipos de entrada e projeções | [#5](https://github.com/rafaaelalves/Mototrack/pull/5) e [#6](https://github.com/rafaaelalves/Mototrack/pull/6) integrados a `develop` |
| Nov/2026 | Estabilização do banco e dos indicadores, depois importação Nubank, revisão, aprendizado, histórico e conciliação | #7–16 em rascunho, com código acumulado no #16 |
| Dez/2026 | Continuidade do projeto, verificação de riscos e priorização de turnos com custos | [#17](https://github.com/rafaaelalves/Mototrack/pull/17) em rascunho, seguido desta revisão documental. O [desenho da Fase 1](superpowers/specs/2026-12-14-margem-por-turno-design.md) aguarda revisão |

## Branches e PRs

No levantamento anterior à criação da branch de planejamento, o GitHub listava **14 branches, 17 PRs e nenhuma issue avulsa**. Os PRs #1–6 foram integrados e #7–17 estavam abertos como rascunhos. O histórico local completo das refs tinha 186 commits distintos e nenhuma tag. Isso não identifica a versão instalada no telefone.

- `master` (padrão) em `1421873` → `develop` (integração) em `b0157f1`, seis commits adiante. A branch remanescente `feat/income-projection` em `360d455` já é ancestral de `develop`.
- #7–10 partem de `develop`. **As pontas dessas quatro branches não são ancestrais do #11.** A comparação de arquivos confirma a consolidação por conteúdo em `98233b6` e revisões seguintes. Os testes específicos, o núcleo de projeção, as migrações e os validadores correspondem. O #11 combinou os dois ajustes do painel, unificou o workflow, extraiu `restoreCore` e adicionou testes integrados.
- `develop` → #11 → #12 → #13 → #14 → #15 → #16 → #17 formam uma cadeia de ancestrais. O #16 está 108 commits à frente do #11 e nenhum atrás. Os sete commits do #17 alteram somente oito arquivos Markdown. Uma nova tarefa deve comparar a ponta atual com esta referência antes de escolher a base.

| PR | Branch e commit analisado | Base | Entrega proposta |
|---|---|---|---|
| [#7](https://github.com/rafaaelalves/Mototrack/pull/7) | chore/phase0-data-foundation · `84d6b50` | develop | Migrações SQLite |
| [#8](https://github.com/rafaaelalves/Mototrack/pull/8) | chore/phase0-backup-safety · `ef2193a` | develop | Validação, cópia e restauração |
| [#9](https://github.com/rafaaelalves/Mototrack/pull/9) | fix/phase0-financial-insights · `0aab0f1` | develop | Categorias e rótulos do painel |
| [#10](https://github.com/rafaaelalves/Mototrack/pull/10) | fix/phase0-projection-semantics · `3a1f6be` | develop | Projeção de entregas |
| [#11](https://github.com/rafaaelalves/Mototrack/pull/11) | integration/phase0 · `cf13de4` | develop | Integração #7–10 |
| [#12](https://github.com/rafaaelalves/Mototrack/pull/12) | feat/nubank-csv-import · `723073f` | #11 | CSV da conta, fila, deduplicação, v2 e variante de teste |
| [#13](https://github.com/rafaaelalves/Mototrack/pull/13) | fix/nubank-review-flow · `226973b` | #12 | Paginação, rascunhos e comparação |
| [#14](https://github.com/rafaaelalves/Mototrack/pull/14) | feat/nubank-review-batches-and-learning · `7e4b4aa` | #13 | Cancelamento de pendências, grupos e sugestões |
| [#15](https://github.com/rafaaelalves/Mototrack/pull/15) | feat/nubank-import-history-rollback · `a9230aa` | #14 | Histórico, reversão e v3 |
| [#16](https://github.com/rafaaelalves/Mototrack/pull/16) | feat/nubank-smart-review · `8cf7f16` | #15 | Revisão por exceções, conciliação, confirmação em lote e v4 |
| [#17](https://github.com/rafaaelalves/Mototrack/pull/17) | docs/codex-handoff · `af7fd45` | #16 | Visão, escopo, QA e continuidade |

**Para integrar o trabalho**, manter as branches originais. Trabalhar a partir da documentação cumulativa em branch própria, com correções pequenas e revisão do conjunto contra `develop`. Antes da integração, atualizar a comparação caso a base tenha avançado. Escolher uma única via para incorporar o conjunto. Não reaplicar os PRs intermediários nem fechar os sobrepostos sem conferir equivalência e obter autorização.

## Evidências de teste

- **GitHub Actions.** Há execução bem-sucedida nas pontas dos PRs #7–16, incluindo [#11](https://github.com/rafaaelalves/Mototrack/actions/runs/43792489384), [#15](https://github.com/rafaaelalves/Mototrack/actions/runs/44548229652) e [#16](https://github.com/rafaaelalves/Mototrack/actions/runs/44786204908). O #16 registrou 93/93 e TypeScript em Node 22. O [workflow](../.github/workflows/quality.yml) restringe pushes a branches específicas e PRs às bases `develop` e `integration/phase0`. Não foi localizada execução de push ou PR para `af7fd45`. O workflow não inclui lint nem Android.
- **Conferência local em 14/12.** `npm run test:unit` em `af7fd45` com Node 24.22.3 passou em 93/93, sem testes ignorados. Os ensaios adicionais abaixo foram feitos em SQLite em memória com dados sintéticos, fora da suíte versionada. Nesta revisão documental ficaram de fora instalação de dependências, nova checagem de tipos, lint, auditoria, bundle, build e aparelho.
- **Migrações históricas.** Bancos criados pelas migrações de `98233b6` (v1), `2f9e2c6` (v2) e `3110968` (v3) passaram individualmente para v4. A amostra tinha duas transações, uma delas inativa, distância de 23.456 m, uma pendência e uma regra a partir de v2, lote e evento na v3. Os registros conferiram após migração, `integrity_check`, validação do objeto v4, reaplicação pelo núcleo SQL e nova inicialização. Falta tornar esses casos permanentes e validar arquivos e SQLite do Expo.
- **Caso de referência do [Gate B](RELEASE_CRITERIA.md#gate-b).** O CSV sintético de cinco linhas foi lido pelo parser e executado no núcleo SQLite. A mesclagem preservou os campos do manual. As despesas ativas passaram de R$ 30 para R$ 58 com duas aprovações e voltaram a R$ 30 após a reversão. As duas reimportações criaram zero linhas novas. O ensaio não exercitou a interface nem o sistema de arquivos.

## Diagnóstico do candidato

### Reproduzido em SQLite em memória em 14/12

| Ensaio | Observado em `af7fd45` | Consequência |
|---|---|---|
| Restaurar v1 com uma transação importada, reprocessar o mesmo ID da nota | Uma linha recuperada, **zero lotes**. Com uma segunda linha nova em outro dia, duas linhas e lote com contagem 1 e intervalo só do segundo dia | O [validador do objeto v4](../src/domain/backupValidation.ts) recusa os dois casos. O [gerador de backup](../src/db/backup.ts) usa essa validação, inclusive para as cópias prévias |
| Repetir o primeiro caso com R$ 12,50 no lançamento e R$ 10,00 no CSV | O [importador](../src/db/nubankImportCore.ts) vinculou pelo marcador apesar da diferença. Sem marcador no controle, a linha ficou pendente e o objeto v4 foi aceito | Há risco de atribuir origem incorreta por uma nota legada |
| Classificar uma compra em A com outra da mesma loja em B | Prévia de duas e duas categorias alteradas para uma linha em cada extrato. Nenhum lançamento criado | “Só neste extrato” alcança outro lote, inclusive na contagem |
| Comparar outra linha com o mesmo dia, direção e valor de uma já importada | Um candidato listado. A operação de mesclar recusou o vínculo anterior | A comparação precisa indicar quando a operação está indisponível |
| Restaurar um objeto v4 sintético incoerente, com uma linha `imported` e outra `merged` apontando para a mesma transação | O validador aceitou e a [prévia de reversão](../src/db/bankBatchRollback.ts) mostrou uma elegível e zero bloqueadas | A origem compartilhada deveria impedir a reversão. O teste parou na prévia, sem executar uma exclusão |

### Leitura de código · validar no fluxo completo

- **Cópia do primeiro lote.** O [seletor de restauração](../src/services/backupFile.ts) rejeita arquivos sem transações quando o banco atual tem lançamentos. O [núcleo SQL](../src/db/restoreCore.ts) considera também fila e lotes. Uma cópia gerada antes da primeira aprovação pode ter só pendências. Verificar acesso àquela cópia após reiniciar. A ação de exportar cria outro arquivo.
- **Regras e seleção.** Em [nubankImportCore](../src/db/nubankImportCore.ts), a prévia de grupo considera linhas sem categoria. A gravação de regras coleta também chaves fora da prévia e pode substituir regras anteriores. A categoria segue a ordem rascunho, regra, padrão do CSV e histórico. Verificar conflitos. Na [tela de revisão](../app/import/nubank.tsx), alternar itens ou lotes rapidamente pode deixar respostas antigas visíveis. A comparação limita a 25 candidatos e as consultas de mesclados e excluídos a 200 cada. O teste de 135 itens do #13 cobre a fila anterior.
- **Edição e painel.** [Novo lançamento](../app/newEntry.tsx) carrega notas técnicas no editor e arredonda os km a uma casa ao abrir. Editar só o título pode converter 23.456 m em 23.500 m. O [painel](../app/index.tsx) consulta o mês inteiro e o [gráfico](../src/ui/charts/MonthlyIncomeExpenseChart.tsx) oculta dias futuros na série realizada. Conferir com entrada futura no mesmo mês e alinhar a data de corte da média.

## Relatos de uso de novembro preservados no handoff de dezembro

- O proprietário instalou o APK do PR #12 como Mototrack (Teste), restaurou um backup antigo do Drive e abriu a fila de um CSV de maio. A restauração gerou cópia prévia do estado vazio. Foram observados o aparente limite de 100, a categoria perdida ao adiar, e a ausência de comparação detalhada de duplicatas. Depois do PR #13, o proprietário relatou “funciona bem” e ainda pediu cancelamento de extratos e reconhecimento de variantes como Oxxo/Oxxo Piscinas. Após a entrega do PR #14, relatou “eu testei e funcionou”. Isso é evidência positiva de uso, não cobertura individual de todos os cenários. Falta evidência explícita de QA Android dos PRs #15 e #16.
- O proprietário planejou abandonar a revisão de maio e restaurar novamente o backup de agosto para recomeçar de um estado conhecido. Não há confirmação de que concluiu essa restauração. A ausência de uma despesa após “Salvar e próxima” não demonstrou erro: categoria em rascunho não é aprovação; a aprovação individual cria o lançamento imediatamente, sem esperar o fim do extrato.
- A dúvida sobre duplicatas já aprovadas motivou o histórico/reversão do #15. A dúvida sobre transferências, controles redundantes e a necessidade de revisar 146 itens motivou a reformulação #16. A revisão por exceções é requisito de produto, não mera mudança visual.
- PR #16 permanece experimental, sem build Android/QA confirmado. A proposta inclui resumo de quatro grupos, classificação sem lançamento, mesclagem que preserva original, confirmação atômica de prontas, backup/schema v4 e desfazer vínculo. Ver ADR-005.
- Não sabemos a versão efetivamente instalada hoje nem se houve teste posterior em outro chat. Confirmar com o proprietário/registro complementar antes de atualizar o aparelho.
- Backups v1–v4 têm compatibilidade declarada na branch recente; restauração substitui estado, não mescla. Informações que não existiam em formatos antigos não podem ser recuperadas. Não tratar como garantia sem verificação.

## Continuidade prática do importador (17–20/11/2026)
- Cópia Windows usada nos testes: `%USERPROFILE%\Documents\Projetos\Mototrack-Importador`, clonada inicialmente com `--single-branch`. O `git fetch origin` sozinho não traz outras branches; adicionar refspec com `git remote set-branches --add origin <branch>` antes de fetch/switch. Não assumir que a pasta original ou a cópia atual estão alinhadas; verificar git status e branch -vv. Nunca resetar/limpar código local sem autorização.
- O perfil EAS `preview-test` define `APP_VARIANT=testing`, app Mototrack (Teste), package `com.rafah_as9.mototrack.test`, scheme `mototrack-test`. A primeira build chegou a gerar keystore e foi testada pelo proprietário; as builds posteriores usam a mesma variante. Não confundir atualização da variante de teste com instalação limpa; exportar backup antes de migração.
- Comandos históricos de build: `npm ci` e `npx eas-cli build --platform android --profile preview-test`. O agente não gerou APK do #16. A primeira instalação de dependências relatou 64 vulnerabilidades (2 críticas, 24 altas, 36 moderadas, 2 baixas) e avisos de depreciação. Isso é um snapshot de novembro, não um diagnóstico atual: auditar árvore e alcance em runtime/build, corrigir o necessário sem `npm audit fix --force` indiscriminado.
- Evolução cumulativa: #12 (61 testes após variante de build), #13 (65), #14 (75), #15 (81), #16 (93). São contagens históricas de CI, não cobertura Android.
- O CSV suportado é da conta Nubank (`Data,Valor,Identificador,Descrição`), não da fatura (`date,title,amount`). IDs externos são técnicos, não campos manuais. Os dados adicionais da mesclagem são exibidos separadamente no detalhe do lançamento via `src/db/bankProvenance.ts`. O marcador legado em notes ainda existe para compatibilidade e prova de origem; não removê-lo isoladamente.

## Continuidade
Parte do histórico veio de conversas anteriores registradas no handoff e foi conferida contra os PRs e a documentação. Outros chats podem complementar fatos e prioridades. Registre data, fonte (PR, commit, teste ou decisão do proprietário), impacto, e se o item é confirmado, hipótese ou pendente. Não inclua dados pessoais. Mantenha este documento atualizado quando houver mudança real, evitando recriar relatórios redundantes.

## Primeira implementação da Fase 0 · 14/12/2026

A branch `fix/phase0-consolidacao` parte da documentação em `c15fab2`. O importador agora conta as linhas recuperadas no lote, recusa origens legadas ambíguas e repara metadados incompletos ao inicializar bancos v4. A correção preserva os lançamentos e o formato de backup. Validação e reversão recusam vínculos compartilhados. Configurações lista as cópias de recuperação locais e permite compartilhar ou restaurar o arquivo escolhido. Uma cópia com fila e zero lançamentos pode ser restaurada após confirmação.

Classificação em grupo atua no extrato escolhido, incluindo a seleção das chaves que serão lembradas. A revisão protege contra respostas assíncronas antigas, sinaliza registros já vinculados, revalida coincidências na confirmação individual e remove os limites fixos na comparação e no histórico. O editor mantém a distância em metros e separa o marcador legado das observações. O painel usa até hoje para os indicadores do mês atual.

### Evidência desta branch

- Node 22.24.0 com lockfile, `npm ci`, 103 testes e TypeScript. Lint sem erros e com três avisos preexistentes em extrato, parser e gráfico.
- Migração de amostras históricas v1, v2 e v3 para v4 repetida em SQLite, com verificação de integridade e restauração. A suíte acrescenta o ciclo v1 → CSV → v4, correção de lote existente, escopo de grupo, origem compartilhada, aprovação individual e retorno à fila pela cópia anterior.
- A auditoria do lockfile retornou 75 alertas, incluindo três críticos em dependências transitivas de ferramentas. O npm propõe atualização maior da EAS CLI para corrigir parte dos alertas de `tar`. A compatibilidade e a correção dessas dependências continuam em avaliação.
- O Expo resolve o pacote `com.rafah_as9.mototrack.test` no perfil isolado. A validação em aparelho ainda precisa cobrir compartilhamento e restauração da cópia específica, troca rápida de seleção, listas longas e migração com Expo SQLite.

## Histórico do PR #18 em a9b9e28 · configuração de build substituída

- O lockfile atualiza `cross-spawn` e `shell-quote`. A EAS CLI 28.3.1 passa a ser dependência de desenvolvimento, com Node 22.13+ e `tar` 8.1.8 fixado para a EAS CLI e o CLI do Expo. A EAS CLI 16 falha ao compactar com `tar` 8, pois usa o export padrão removido nessa versão. A CLI escolhida compactou, listou e extraiu uma amostra local. Também leu o perfil `preview-test` com APK interno e `APP_VARIANT=testing`.
- A auditoria do registro npm passou de 75 para 65 alertas, com **zero críticos** no lockfile atualizado. Permanecem 20 altos, 42 moderados e 3 baixos. A contagem inclui ferramentas de desenvolvimento e dependências usadas pelo aplicativo. O Expo Router e dependências de navegação ainda aparecem na auditoria. As resoluções mais amplas foram descartadas porque introduziam Expo 58 ou React Native 0.89 aninhados no projeto SDK 54.
- A suíte agora monta bancos com as estruturas SQL históricas v1, v2 e v3. Verifica IDs, índices, estados do importador, regras e eventos preservados após migrar e reiniciar. Também verifica o 26º candidato e o 201º item dos históricos de mesclagem e exclusão.
- Os [arquivos sintéticos do roteiro Android](RELEASE_CRITERIA.md#gate-b) foram exercitados em SQLite. Restaurar o JSON v1 e importar o CSV recupera o lançamento de R$ 20,00 e prepara quatro pendências. O teste em aparelho segue pendente.

## Correção do prebuild Android

A [tentativa EAS](https://expo.dev/accounts/rafah_as9/projects/Mototrack/builds/6277304e-bba2-4b97-9268-39067472bf40) falhou com Node 20.19.4. O erro `extract needs input or file` também ocorreu localmente com Node 22.24.0 em a9b9e28. O teste anterior de compactação da EAS CLI não exercitava a extração por stream feita pelo Expo CLI.

- Removidos o override global de `tar` e a EAS CLI do projeto. O lockfile resolve `@expo/cli@54.0.28 → tar@7.5.24` dentro da faixa declarada. A ferramenta externa respondeu a `npm run eas -- --version` com 28.3.1. O leitor de perfis da CLI confirmou APK interno, Node 22.24.0 e variante de teste.
- Expo 54.0.38 e outros 13 pacotes alinhados ao SDK 54, com React Native 0.81.5. A instalação limpa revelou que Babel dependia da localização transitiva do preset. Agora `babel-preset-expo` é dependência direta de desenvolvimento. Ícone de 372 × 372 com 13 colunas transparentes de cada lado, preservando os pixels originais.
- Em cópia descartável, uma declaração desatualizada reproduziu TS2345 em `settings.tsx:90`. A regeneração passou e uma rota deliberadamente inexistente continuou sendo recusada. Nenhuma alteração nas telas, no SQLite, nos backups ou nos dados.

### Evidências locais da correção

Em cópia descartável com `APP_VARIANT=testing`, Node 22.24.0 e npm 11.19.1, passaram `npm ci`, Expo Doctor 18/18, Expo install --check, 107/107 testes, tipos regenerados, lint (zero erros e três avisos preexistentes), export Android e `expo prebuild --no-install --platform android`. O Gradle gerado e a configuração Expo confirmaram `com.rafah_as9.mototrack.test`. Sem variante, o ID continua `com.rafah_as9.Mototrack`. O bundle foi exportado novamente após retirar o plugin obsoleto `expo-router/babel`. Não houve nova build EAS, compilação Gradle, instalação ou QA em aparelho.

### Auditoria do lockfile

| Árvore npm | Críticos | Altos | Moderados | Baixos | Total |
|---|---:|---:|---:|---:|---:|
| Completa | 0 | 7 | 27 | 1 | 35 |
| Sem devDependencies | 0 | 7 | 22 | 1 | 30 |

Também foram atualizadas dependências transitivas dentro das faixas permitidas, incluindo `ws`, `js-yaml`, `node-forge` e `@xmldom/xmldom`. Os relatórios contam pacotes afetados, inclusive por propagação. A CLI externa não integra essas contagens. A árvore sem devDependencies ainda inclui ferramentas do Expo. Para investigar alcance, foi usado `expo export --platform android --source-maps` e conferida a lista de fontes do Hermes, sem publicar os mapas.

- **Aplicativo.** Quatro alertas altos estão na cadeia de navegação presente no bundle. `expo-router` e `@react-navigation/core` usam `query-string`, que depende de `decode-uri-component`. URLs malformadas podem consumir CPU durante a decodificação. A presença do módulo não comprova exploração no app. Reavaliar links externos e acompanhar correção compatível antes de distribuir publicamente. Evitar trocar de SDK automaticamente.
- **Ferramentas.** Os outros três altos são `tar` (extração), `image-size` (Metro) e `postcss` (configuração Metro). Nenhum apareceu no mapa Android. A série 7 do tar ainda tem avisos de extração de links e consumo de recursos. Usar apenas o template local `expo/template.tgz` fornecido pelo pacote com integridade registrada no lockfile, em ambiente descartável, sem templates externos ou arquivos não confiáveis. Rever a correção quando o CLI suportar uma versão segura. Esses riscos continuam abertos mesmo com a CI verde.

## Sessão Android após a correção do prebuild · PR #18

O proprietário relatou restauração de backup com histórico até meados de agosto, importações mensais de agosto a novembro e retorno de uma decisão de não importar. Em dezembro, uma divergência entre linhas do próprio arquivo interrompeu a leitura antes do SQLite. Versão exata instalada, aparelho e conteúdo das linhas não confirmados. Não solicitar CSV real para reproduzir.

A correção separa conflitos internos antes da fila e preserva o bloqueio de divergências com o banco. [Roteiro e alternativa para o APK anterior](QA_BUILD_ANDROID_NUBANK.md#5-identificador-repetido-no-mesmo-csv). A confirmação em aparelho segue pendente. A sessão relatada não comprova todos os casos do Gate B.

O proprietário esclareceu que a linha 18 é o estorno da 17. A variante atual oferece revisão conjunta para estorno integral explícito e bloqueia os dois lados na aprovação em lote. O exemplo de dezembro é fictício. O valor e a data reais não foram acessados. [Decisão e compatibilidade](ADR-002-nubank-import.md#estorno-integral-com-o-identificador-da-saída).

## Evidência local da candidata 1A

Em checkout descartável com Node 22.24.0 e `APP_VARIANT=testing`, instalação limpa, Expo Doctor 18/18, SDK alinhado, tipos regenerados e 133 testes passaram. Lint com zero erros e os três avisos anteriores. Bundle Hermes e prebuild Android concluídos. Expo e Gradle confirmaram `com.rafah_as9.mototrack.test`. A auditoria completa apontou 35 alertas, com sete altos, 27 moderados e um baixo. Sem dependências de desenvolvimento, 30 alertas e os mesmos sete altos.

O teste combinado em SQLite usou o CSV sintético de dezembro com estorno, um gasto importado vinculado ao turno e backup v5. Após restaurar e reimportar, o lote não duplicou. Reverter as despesas preservou a margem salva de R$ 124 e sinalizou o vínculo para revisão. A tela e o seletor de arquivos ainda precisam ser exercitados no Android.
