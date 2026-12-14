# Estado do projeto — handoff de 14/12/2026

## Referências verificadas no GitHub
- master (branch padrão): 1421873f2af2f1a5fbd07d8b85421b2c99677370; develop: b0157f1b42023f6050d64d2425013eb04e2e57d9. PRs #5 e #6 já integrados a develop, não partir cegamente de master.
- integration/phase0: cf13de4b82a652ecebf999e16b516d21ef832b00.
- feat/nubank-smart-review: 8cf7f16263948370fd0467a518edd8da3c5b59d7, base de código deste handoff. Comparação GitHub confirma que contém integration/phase0 (108 commits à frente, 0 atrás).
- 10 PRs de implementação (#7–16) abertos, todos drafts, além do PR documental [#17](https://github.com/rafaaelalves/Mototrack/pull/17). Última alteração de código anterior ao handoff: 20/11/2026. Não houve integração desses PRs em develop/master.
- A branch docs/codex-handoff parte do último commit acima. É documentação apenas; não implica aprovação do código.

| PR | Branch | Base | Entrega proposta |
|---|---|---|---|
| [#7](https://github.com/rafaaelalves/Mototrack/pull/7) | chore/phase0-data-foundation | develop | migrações SQLite |
| [#8](https://github.com/rafaaelalves/Mototrack/pull/8) | chore/phase0-backup-safety | develop | backup seguro |
| [#9](https://github.com/rafaaelalves/Mototrack/pull/9) | fix/phase0-financial-insights | develop | dashboard |
| [#10](https://github.com/rafaaelalves/Mototrack/pull/10) | fix/phase0-projection-semantics | develop | projeções |
| [#11](https://github.com/rafaaelalves/Mototrack/pull/11) | integration/phase0 | develop | integração #7–10 |
| [#12](https://github.com/rafaaelalves/Mototrack/pull/12) | feat/nubank-csv-import | integration/phase0 | parser, fila, dedupe, backup v2 |
| [#13](https://github.com/rafaaelalves/Mototrack/pull/13) | fix/nubank-review-flow | feat/nubank-csv-import | paginação e rascunhos |
| [#14](https://github.com/rafaaelalves/Mototrack/pull/14) | feat/nubank-review-batches-and-learning | fix/nubank-review-flow | cancelar pendências, aprendizado |
| [#15](https://github.com/rafaaelalves/Mototrack/pull/15) | feat/nubank-import-history-rollback | feat/nubank-review-batches-and-learning | histórico, reversão, v3 |
| [#16](https://github.com/rafaaelalves/Mototrack/pull/16) | feat/nubank-smart-review | feat/nubank-import-history-rollback | revisão inteligente, v4 |

Não reaplicar automaticamente #7–10 ou #12–16 sobre a branch cumulativa. Conferir diffs, ancestralidade e eventuais alterações ausentes; consolidar uma vez, com base atualizada e revisão do proprietário.

## Evidências e limites
- CI do HEAD anterior ao handoff aprovado em [run 44786204908](https://github.com/rafaaelalves/Mototrack/actions/runs/44786204908), com Node 22, npm ci, TypeScript e testes unitários. A execução final registrou 93/93 testes aprovados e TypeScript sem erros, no commit 8cf7f16263948370fd0467a518edd8da3c5b59d7; reexecutar para estabelecer o baseline atual. O workflow não executa lint ou Android. Seus filtros de branch não cobrem necessariamente novas branches.
- **QA humano de novembro (relato direto do proprietário nesta conversa, não logs instrumentados):** o APK inicial do PR #12 foi instalado como Mototrack (Teste); restaurou um backup antigo do Drive e abriu a fila de um CSV de maio. A restauração gerou cópia prévia do estado vazio. Foram observados o aparente limite de 100, a categoria perdida ao adiar, e a ausência de comparação detalhada de duplicatas. Depois do PR #13, o proprietário relatou “funciona bem”; ainda pediu cancelamento de extratos e reconhecimento de variantes como Oxxo/Oxxo Piscinas. Após a entrega do PR #14, relatou “eu testei e funcionou”. Isso é evidência positiva de uso, não cobertura individual de todos os cenários. Não há resultado explícito de QA dos PRs #15/#16 nesta conversa.
- O proprietário planejou abandonar a revisão de maio e restaurar novamente o backup de agosto para recomeçar de um estado conhecido. Não há confirmação de que concluiu essa restauração. A ausência de uma despesa após “Salvar e próxima” não demonstrou erro: categoria em rascunho não é aprovação; a aprovação individual cria o lançamento imediatamente, sem esperar o fim do extrato.
- A dúvida sobre duplicatas já aprovadas motivou o histórico/reversão do #15. A dúvida sobre transferências, controles redundantes e a necessidade de revisar 146 itens motivou a reformulação #16. A revisão por exceções é requisito de produto, não mera mudança visual.
- PR #16 permanece experimental, sem build Android/QA confirmado. A proposta inclui resumo de quatro grupos, classificação sem lançamento, mesclagem que preserva original, confirmação atômica de prontas, backup/schema v4 e desfazer vínculo. Ver ADR-005.
- Não sabemos a versão efetivamente instalada hoje nem se houve teste posterior em outro chat. Confirmar com o proprietário/registro complementar antes de atualizar o aparelho.
- Backups v1–v4 têm compatibilidade declarada na branch recente; restauração substitui estado, não mescla. Informações que não existiam em formatos antigos não podem ser recuperadas. Não tratar como garantia sem verificação.

## Continuidade prática do importador (17–20/11/2026)
- Cópia Windows usada nos testes: `C:\Users\rafae\Documents\Projetos\Mototrack-Importador`, clonada inicialmente com `--single-branch`. O `git fetch origin` sozinho não traz outras branches; adicionar refspec com `git remote set-branches --add origin <branch>` antes de fetch/switch. Não assumir que a pasta original ou a cópia atual estão alinhadas; verificar git status e branch -vv. Nunca resetar/limpar código local sem autorização.
- O perfil EAS `preview-test` define `APP_VARIANT=testing`, app Mototrack (Teste), package `com.rafah_as9.mototrack.test`, scheme `mototrack-test`. A primeira build chegou a gerar keystore e foi testada pelo proprietário; as builds posteriores usam a mesma variante. Não confundir atualização da variante de teste com instalação limpa; exportar backup antes de migração.
- Comandos históricos de build: `npm ci` e `npx eas-cli build --platform android --profile preview-test`. O agente não gerou APK do #16. A primeira instalação de dependências relatou 64 vulnerabilidades (2 críticas, 24 altas, 36 moderadas, 2 baixas) e avisos de depreciação. Isso é um snapshot de novembro, não um diagnóstico atual: auditar árvore e alcance em runtime/build, corrigir o necessário sem `npm audit fix --force` indiscriminado.
- Evolução cumulativa: #12 (61 testes após variante de build), #13 (65), #14 (75), #15 (81), #16 (93). São contagens históricas de CI, não cobertura Android.
- O CSV suportado é da conta Nubank (`Data,Valor,Identificador,Descrição`), não da fatura (`date,title,amount`). IDs externos são técnicos, não campos manuais. Os dados adicionais da mesclagem são exibidos separadamente no detalhe do lançamento via `src/db/bankProvenance.ts`. O marcador legado em notes ainda existe para compatibilidade e prova de origem; não removê-lo isoladamente.

## Verificações dirigidas antes de fechar o candidato (leitura estática do HEAD, 14/12)
Não são resultados de reprodução Android. Corrigir os casos comprovados por teste, mantendo escopo do Gate A:
1. **Escopo de classificação em massa:** em `src/db/nubankImportCore.ts`, `getPendingCategoryGroupCore`, `categorizePendingGroupCore` e `rememberCategoryGroupCore` filtram origem/status/tipo/chave, mas não `createdAt`. Logo a UI “Só neste extrato” pode alterar categorias de outros lotes pendentes. Limitar seleção, prévia e escrita ao lote correto; lembrar para o futuro é uma regra separada. Teste com dois lotes e a mesma loja, preservando decisões e regras previamente escolhidas.
2. **Recuperação de backup v1 e integridade do lote:** `stageNubankRowsCore` recupera uma linha pelo marcador legado em notes e incrementa repeated, mas não created nem intervalo; só cria metadados de lote se created > 0. Uma importação composta apenas por recuperadas pode produzir linhas órfãs; lote misto pode ter contagem original incorreta e o backup v4 pode ser rejeitado. Testar recuperadas puras e misturadas, vínculos/dados conflitantes, exportação/restauração v4 e reimportação. Não alterar lançamentos manuais.
3. **Revisão/recuperação acessível:** consultas de mesclados e excluídos têm LIMIT 200 sem offset; comparação de candidatos limita a 25. Implementar navegação ou outra forma explícita de alcançar todos, sem apresentar subconjunto como total. Verificar troca rápida de item/lote: `chooseItem` carrega matches assincronamente e um efeito limpa a lista; resultados antigos não podem ser aplicados à seleção nova. Validar ausência de candidato existente em coincidência interna do CSV, indicar claramente que são duas linhas bancárias, não registros manuais.
4. **Aprendizado e clareza:** verificar prioridade da regra explícita, histórico consistente e heurística (atualmente manual → regra → parser → histórico apenas se não houver categoria). Conflito de histórico não deve virar confiança automática. Mostrar rótulo de categoria e motivo em português, não chaves internas. Exibir ações de grupo apenas quando aplicáveis, com contagem e exemplos; manter confirmação em lote e possibilidade de revisar todos. Não ampliar para aliases universais ou novos bancos nesta entrega.

## Bloqueadores da primeira entrega
1. Reconciliar o estado real das branches/PRs e a documentação, sem duplicar código nem perder trabalho.
2. Reexecutar testes, tipos, lint e verificações de configuração/bundle; corrigir regressões e bloqueadores do escopo, não iniciar Fase 1.
3. Consolidar os cenários de QA Android e validar migração/backup/UX com dados sintéticos. APK isolado apenas com autorização/credenciais necessárias.
4. Entregar candidato revisável; aprovação Android e autorização de merge/release permanecem com o proprietário.

## Continuidade
O histórico deste handoff foi recuperado parcialmente de conversas anteriores e conferido contra PRs/docs. Outros chats podem complementar fatos e prioridades. Registre data, fonte (PR, commit, teste ou decisão do proprietário), impacto, e se o item é confirmado, hipótese ou pendente. Não inclua dados pessoais. Mantenha este documento atualizado quando houver mudança real, evitando recriar relatórios redundantes.
