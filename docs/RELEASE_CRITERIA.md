# Critérios de entrega do Mototrack

**[Fase 3](QA_PAINEL.md)** · Validar troca e persistência de visão, totais e filtros equivalentes, uso sem veículo, mês vazio e turno único. Conferir consumo com parciais e lacunas, privacidade do texto selecionável e restauração das novas categorias e campos opcionais. Manter os critérios das etapas anteriores.

**[Fase 2](QA_RENTABILIDADE.md)** · Conferir totais ponderados, amostras mínimas, margens negativas, sobreposições, despesas alteradas, trajetos e edição pelo relatório. Exigir que a simulação preserve o caixa, separe datas de referência e avaliação e mostre o erro em mês encerrado. Validar retorno de tela e restauração dos campos opcionais em aparelho.

**[Fase 1C](QA_VEICULO.md)** · Exigir migração v6 → v7 e restauração v7 com diário, turnos e repasses. Validar em aparelho as medições entre tanques cheios com parciais e lacunas, a separação por veículo, o primeiro limite de revisão e a correção de leituras. Confirmar que salvar no diário preserva o caixa e aplicar uma taxa mantém os turnos registrados e os demais parâmetros.

**[Fase 1B](QA_REPASSES.md)** · Exigir migração v5 → v6 sem alterar caixa, histórico ou pendências, restauração v6 com vínculos e leitura de backups legados. Testar no Android os dois sentidos de cadastro, recebimentos parciais e agrupados entre meses, excesso, toque duplo, edição, desvinculação e reversão. Conferir que mudar o recebido preserva a margem e que fechar um turno sozinho preserva o caixa.

**[Teste conjunto de dezembro e turnos](QA_TURNOS_ANDROID.md)** · A candidata combinada usa v5 e inclui 1A por solicitação do proprietário. A autorização de teste conjunto não encerra o Gate B. Para ela, testar também a migração v4 → v5 e os turnos. As referências ao JSON v4 abaixo descrevem a base da Fase 0.

**14/12/2026 · Gates A, B e C pendentes.** A [análise da base](CURRENT_STATE.md) registra os resultados existentes. Cada aprovação vale para o commit examinado. Atualizar o registro quando uma correção alterar o candidato.

## Gate A · Candidato técnico

Na próxima tarefa de desenvolvimento, reproduzir cada falha em uma base sintética e incorporar o caso à suíte quando automatizável. Registrar resultado anterior e posterior, inclusive falhas já presentes.

### 0.1 · Base e qualidade

- [ ] Verificar a cadeia de #7–17 descrita no [estado atual](CURRENT_STATE.md), a ponta da documentação e o diff contra `develop`. Preservar as branches existentes. Descrever o que já está contido no candidato.
- [ ] Rodar `npm ci`, `npm run test:unit`, `npm run typecheck` e `npm run lint` com Node 22. Registrar versão, saída e falhas. Confirmar se o workflow cobre a nova branch ou a base do PR. Documentar qualquer impedimento ambiental e o que falta executar.
- [ ] Reavaliar dependências e o alcance de alertas em execução e build. Tratar os riscos que bloqueiam a entrega mantendo a compatibilidade com Expo. A contagem de novembro é histórica. Evitar atualização forçada em massa.

### 0.2 · Preservação e recuperação

- [ ] Cobrir instalação nova, legado v0, bancos v1, v2 e v3 com estruturas históricas e atualização até v4. Conferir IDs, centavos, notas, km ausentes, exclusões, índices, decisões, regras, vínculos e eventos. Repetir a inicialização. Rejeitar versão futura ou estrutura incompatível sem apagar dados.
- [ ] Restaurar JSON v1 com marcador legado e reimportar o CSV. Cobrir só recuperadas, recuperadas + novas, IDs já presentes e intervalo sobreposto. Cada linha recuperada pertence a um lote válido. Contagem original e datas refletem todas as linhas daquele lote. Gerar e restaurar v4 e repetir o CSV sem duplicar. Verificar também a recuperação segura de uma base já afetada, preservando os originais e sinalizando ambiguidades.
- [ ] Validar origem diante de marcador repetido, mudança de direção, valor ou data, vínculo anterior e transação inativa. Impedir associação automática ambígua e reativação indevida. Em v4 sintético com duas origens para a mesma transação, rejeitar a inconsistência antes de substituir o banco e bloquear reversão se a inconsistência já existir na base.
- [ ] Aceitar formatos v1–v4 com avisos das limitações de cada versão. Recusar arquivo inválido ou realmente vazio quando puder apagar dados. Salvar e reler a cópia prévia. Falha ao escrever, reler ou executar SQL mantém o estado anterior. Exercitar falha no meio da restauração, da aprovação e da reversão.
- [ ] Antes de aprovar o primeiro lote, salvar cópia com fila e zero lançamentos. Depois da aprovação, localizar essa cópia específica, exportá-la e restaurá-la mediante confirmação de substituição. Recuperar a fila e o estado financeiro anteriores.

### 0.3 · Revisão sob controle do entregador

- [ ] Aceitar CSV da conta. Recusar arquivo de cartão, linha inválida e mesmo identificador com dados divergentes sem escrita parcial. Reimportação e sobreposição não duplicam. Classificar e adiar preservam os rascunhos sem criar transações.
- [ ] Em dois lotes abertos com loja idêntica e variantes, “Só neste extrato” restringe contagem, exemplos e gravação ao selecionado. “Lembrar nas próximas” grava apenas chaves autorizadas. Preservar rascunhos e regras fora do alcance apresentado. Não aprovar por inferência.
- [ ] Selecionar rapidamente itens e lotes. Respostas antigas nunca substituem a seleção atual. Se o arquivo for inteiramente conhecido, informar isso sem induzir aprovação de outro lote. Distinguir colisão interna do CSV de coincidência com lançamento existente e sinalizar candidatos já vinculados.
- [ ] Alcançar o 26º candidato e o 201º registro tanto de mesclados quanto de excluídos. Comparar quantidades com o banco. Oferecer reabertura só para decisões elegíveis e permitir desfazer mesclagens preservando o manual.
- [ ] Conferir que as quatro classes somam todas as pendências do lote. Exibir categoria, origem da sugestão e motivo em português. Respeitar escolhas explícitas e tratar histórico conflitante como dúvida. Manter revisão individual opcional das prontas e obrigatória das ambiguidades.
- [ ] A aprovação em lote revalida prévia, IDs, categorias, valores e coincidências na transação. Mudança invalida a operação inteira. Se surgir duplicata após a prévia individual, exigir nova decisão explícita antes de adicionar como novo. Mesclar preserva o original. Cancelar remove apenas pendências. Reverter afeta apenas importadas ativas, íntegras, sem edição e com origem comprovada.

### 0.4 e 0.5 · Painel e preparação

- [ ] Conferir a soma das categorias, incluindo as menores e os lançamentos sem categoria, no mês atual e no encerrado. Somente entregas alimentam a tendência. Salário, receitas únicas e gastos pontuais ficam pelos valores registrados. Usar o mesmo corte para receita realizada e média no painel e no gráfico, inclusive com data futura. Não inferir lucro por km com distância ausente.
- [ ] Editar apenas o título de uma entrada de 23.456 m e preservar os 23.456 m. Em uma importada, preservar a origem e as notas pessoais sem transformar o identificador técnico em campo de edição. A edição deve impedir reversão automática.
- [ ] Conferir [Expo, EAS e isolamento](QA_BUILD_ANDROID_NUBANK.md), exigir na CI do commit instalação limpa, SDK alinhado, Doctor sem falhas, rotas regeneradas, tipos, testes, lint, auditorias completa e sem devDependencies, bundle e prebuild Android sem instalação. Conferir o ID de teste no Expo e no Gradle. Bloquear alertas críticos e avaliar individualmente os altos antes de promover a candidata. Registrar a evidência e os riscos residuais. Resolver falhas bloqueadoras ao alcance do ambiente. Manter visíveis impedimentos externos e qualquer evidência ainda necessária.

## Gate B

Realizar **uma sessão de QA Android no Mototrack (Teste)** com dados sintéticos e cópias externas verificadas. Seguir a [preparação da build](QA_BUILD_ANDROID_NUBANK.md). O pacote obrigatório é `com.rafah_as9.mototrack.test`. Nunca substituir ou desinstalar o principal.

### Caso de referência para o extrato

Em base de teste vazia, cadastrar uma única despesa manual de R$ 30,00 em 02/05/2026, título “Compra de teste”, categoria Outros e uma observação. Baixar o [CSV de teste](../tests/fixtures/qa-nubank-conta.csv). Todos os identificadores são fictícios.

| Ação | Resultado esperado | Despesas ativas |
|---|---|---:|
| Selecionar CSV | 5 pendências = 2 prontas, 1 possível duplicata, 1 sem categoria e 1 sugestão de não contabilizar | R$ 30,00 |
| Mesclar a coincidência de R$ 30 com o manual | 4 pendências. Título, categoria e observação permanecem | R$ 30,00 |
| Aprovar as duas prontas após conferir a prévia | 2 pendências. Entram somente R$ 20 + R$ 8 | R$ 58,00 |
| Reimportar o arquivo | 0 novas. Pix e fatura aguardam decisão | R$ 58,00 |
| Reverter as duas importadas sem edição | 1 manual ativo com vínculo preservado, 2 inativas, 2 pendentes | R$ 30,00 |

### Roteiro de aparelho

1. Conferir instalação nova, persistência após reinício e atualização controlada de base antiga. Verificar cadastro, edição, exclusão e painel com os casos de 0.4 em uma base separada.
2. Rodar o caso de referência. Conferir entradas, despesas, resumo e histórico em cada passo. Reimportar após a reversão e confirmar que nada foi duplicado.
3. Usar mais de 100 linhas, dois extratos, período sobreposto, coincidências internas, lojas parecidas, Pix a terceiros e transferência própria. Testar rolagem, filtros, troca rápida, rascunhos e classificação com e sem regra. Verificar sugestões no cadastro manual e acesso aos últimos registros das listas extensas.
4. Desfazer vínculo, adicionar como novo com confirmação e reabrir ignoradas. Conferir motivo de não contabilização, cancelamento e reimportação. Editar uma importada e verificar que a reversão preserva editadas, manuais e mescladas. Rejeitar CSV inválido e fatura de cartão.
5. Localizar a cópia anterior ao primeiro lote e restaurá-la. Exercitar backups v1–v4, exportação externa, alertas de substituição e reinício. Conferir transações, pendências, regras, vínculos e eventos disponíveis em cada versão. Executar o ciclo v1 → CSV → v4 em base separada com o [backup v1 sintético](../tests/fixtures/qa-nubank-backup-v1.json) e o mesmo CSV. Esperar um lançamento ativo de R$ 20,00, quatro pendências e uma origem recuperada. Exportar v4, restaurar e reimportar o CSV. Nenhuma movimentação nova deve aparecer.

Registrar por cenário **commit, build, aparelho, Android, estado inicial, esperado, observado e PASS / FAIL / BLOCKED**. Agrupar falhas, corrigir e repetir os cenários afetados. Os roteiros antigos em `QA_*.md` documentam versões específicas. Para o fluxo atual, consultar o [ADR-005](ADR-005-smart-review.md) e os casos acima.

## Gate C · Integração e lançamento

- [ ] Gates A e B aprovados para o candidato, com zero perda de dados, alteração indevida de manual, duplicação silenciosa ou bloqueio de recuperação nos cenários críticos. Registrar pendências cosméticas separadamente.
- [ ] Conferir a equivalência final dos PRs sobrepostos e obter aprovação do proprietário para integrar em `develop`. Fechamento de PRs anteriores e eventual release em `master` exigem autorização própria.
- [ ] Documentar a versão, as cópias externas e como recuperar os dados se a atualização falhar. Um binário antigo pode recusar um banco mais recente. Validar o par app e backup compatível antes de considerar retorno à versão anterior.

Se faltar aparelho, credencial ou autorização para a build, entregar a evidência técnica disponível, registrar o bloqueio e manter o Gate B pendente. A integração da candidata aguarda a conclusão deste marco.
