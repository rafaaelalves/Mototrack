# Estado do projeto — handoff de 14/12/2026

## Referências verificadas no GitHub
- master (branch padrão): 1421873f2af2f1a5fbd07d8b85421b2c99677370; develop: b0157f1b42023f6050d64d2425013eb04e2e57d9. PRs #5 e #6 já integrados a develop, não partir cegamente de master.
- integration/phase0: cf13de4b82a652ecebf999e16b516d21ef832b00.
- feat/nubank-smart-review: 8cf7f16263948370fd0467a518edd8da3c5b59d7, base de código deste handoff. Comparação GitHub confirma que contém integration/phase0 (108 commits à frente, 0 atrás).
- 10 PRs abertos, todos drafts. Última alteração de código/documentação anterior ao handoff: 20/11/2026. Não houve integração desses PRs em develop/master.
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
- CI do HEAD anterior ao handoff aprovado em [run 44786204908](https://github.com/rafaaelalves/Mototrack/actions/runs/44786204908), com Node 22, npm ci, TypeScript e testes unitários. Relato anterior registra 93 testes aprovados; reexecutar para estabelecer o baseline atual. O workflow não executa lint ou Android. Seus filtros de branch não cobrem necessariamente novas branches.
- Teste humano de uma versão anterior do importador: restauração do backup e seleção/importação de CSV para revisão funcionaram; foram observados limite aparente de 100, perda de categoria ao adiar e dificuldade em tratar duplicatas. Feedback posterior: classificação de variantes de nomes, cancelamento e revisão excessivamente manual. PRs #13–16 propõem correções; não considerar confirmadas no aparelho.
- PR #16 permanece experimental, sem build Android/QA confirmado. A proposta inclui resumo de quatro grupos, classificação sem lançamento, mesclagem que preserva original, confirmação atômica de prontas, backup/schema v4 e desfazer vínculo. Ver ADR-005.
- Não sabemos a versão efetivamente instalada hoje nem se houve teste posterior em outro chat. Confirmar com o proprietário/registro complementar antes de atualizar o aparelho.
- Backups v1–v4 têm compatibilidade declarada na branch recente; restauração substitui estado, não mescla. Informações que não existiam em formatos antigos não podem ser recuperadas. Não tratar como garantia sem verificação.

## Bloqueadores da primeira entrega
1. Reconciliar o estado real das branches/PRs e a documentação, sem duplicar código nem perder trabalho.
2. Reexecutar testes, tipos, lint e verificações de configuração/bundle; corrigir regressões e bloqueadores do escopo, não iniciar Fase 1.
3. Consolidar os cenários de QA Android e validar migração/backup/UX com dados sintéticos. APK isolado apenas com autorização/credenciais necessárias.
4. Entregar candidato revisável; aprovação Android e autorização de merge/release permanecem com o proprietário.

## Continuidade
O histórico deste handoff foi recuperado parcialmente de conversas anteriores e conferido contra PRs/docs. Outros chats podem complementar fatos e prioridades. Registre data, fonte (PR, commit, teste ou decisão do proprietário), impacto, e se o item é confirmado, hipótese ou pendente. Não inclua dados pessoais. Mantenha este documento atualizado quando houver mudança real, evitando recriar relatórios redundantes.
