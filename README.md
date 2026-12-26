# Mototrack

Controle offline de ganhos, despesas e quilometragem para entregadores. O objetivo é responder duas perguntas do dia a dia. **Quanto entrou e saiu no mês? Quanto sobrou pelo trabalho em cada turno?** A primeira já orienta o painel. A segunda aparece em Turnos, com a estimativa detalhada de custos da moto.

> **Fase 3 em teste** · Em `feat/phase3-painel`, escolha **Entregas** ou **Pessoal** na tela inicial. As duas visões usam os mesmos lançamentos. Em **Personalizar**, escolha quais blocos mostrar. Veja [como testar o painel e o diário](docs/QA_PAINEL.md). Faça um backup externo antes de atualizar.

> **Fase 2** · Na branch `feat/phase2-rentabilidade`, abra **Rentabilidade dos turnos** no painel para comparar o mês ou simular metas. [Roteiro Android e exemplos de cálculo](docs/QA_RENTABILIDADE.md). Guarde um backup externo antes de atualizar.

| Quero entender… | Onde começar |
|---|---|
| O público, o problema e as decisões de produto | [Visão do produto](docs/PRODUCT_VISION.md) |
| O que já entrou no projeto e o que continua em revisão | [Estado, branches e evidências](docs/CURRENT_STATE.md) |
| As prioridades e o que vem depois | [Roadmap](docs/ROADMAP.md) · [Margem por turno](docs/superpowers/specs/2026-12-14-margem-por-turno-design.md) |
| A próxima tarefa de desenvolvimento | [Instruções para agentes](AGENTS.md) · [Consolidação do candidato](docs/CODEX_HANDOFF.md) |
| Como validar e decidir uma integração | [Critérios de entrega e sessão Android](docs/RELEASE_CRITERIA.md) |

## O que existe nesta base

- **Lançamentos.** Cadastro, edição, exclusão lógica, consulta por período e detalhes. Entradas distinguem entregas, salário e receita única. Há categorias de despesas, notas e distância opcional. Valores em centavos e distâncias em metros.
- **Turnos.** Início imediato ou registro retroativo, perfil da moto, gastos diretos, margem estimada por hora e por km e histórico de correções. O fechamento não cria lançamentos no caixa.
- **Rentabilidade.** Compare margem por hora e km, abra as pendências e estime o tempo para uma meta a partir do seu histórico. A seleção por mês, últimos 90 dias ou histórico completo aceita filtro por moto.
- **Repasses.** Ao lançar uma entrada de Entregas, preencha o turno ali mesmo ou vincule um existente. Também é possível conferir pelo histórico. Um depósito pode pagar vários turnos e um turno pode receber em parcelas.
- **Diário da moto.** Em Turnos → Abastecimentos e manutenção, acompanhe consumo entre tanques cheios, valor por km e revisões. Aplique cada sugestão ao perfil se desejar. Os registros do diário mantêm o caixa intacto.
- **Painel.** Entradas, saídas e resultado registrado do mês, categorias, gráfico mensal e receitas de entregas da semana atual. A tendência extrapola apenas entregas. O resultado registrado depende dos lançamentos e pode diferir do saldo bancário.
- **Backup local.** O candidato usa SQLite e JSON v7, com leitura de formatos anteriores. Restaurar substitui os dados. Há [casos de recuperação em aberto](docs/CURRENT_STATE.md#diagnóstico-do-candidato), inclusive após reimportar um CSV sobre um backup antigo.
- **Importação experimental.** CSV da conta Nubank, análise de pendências, comparação de coincidências, classificação em grupo, confirmação explícita, histórico e reversão seletiva. Classificar guarda uma proposta de categoria. Mesclar vincula a origem a um registro existente. Confirmar uma nova inclusão cria o lançamento. A fatura do cartão tem outro formato e fica fora deste fluxo.

## Desenvolvimento local

O projeto usa React Native, Expo SDK 54, Expo Router, TypeScript e `expo-sqlite`. Para testar a candidata combinada, use Git, Node 22.24.0 (arquivo `.nvmrc`) e npm com o lockfile do projeto.

```sh
git clone --branch feat/phase3-painel https://github.com/rafaaelalves/Mototrack.git
cd Mototrack
git rev-parse HEAD
npm ci
npm run test:unit
npm run typecheck
npm run lint
npm start
```

O último comando inicia o servidor do Expo. Para conferir o aplicativo no Android use o [procedimento da variante isolada](docs/QA_BUILD_ANDROID_NUBANK.md). Trabalhe com dados sintéticos e guarde uma cópia externa antes de atualizar qualquer instalação de teste. Extratos, backups pessoais e credenciais devem ficar fora do repositório.

## Onde fica cada parte

| Área | Responsabilidade |
|---|---|
| [app](app) | Rotas e telas do painel, extrato, cadastro, detalhe, configurações e [revisão Nubank](app/import/nubank.tsx) |
| [src/domain](src/domain) | Categorias, projeção, agrupamento de despesas, validação de backup e interpretação do CSV |
| [src/db](src/db) | Migrações de `painel_v2.db`, lançamentos, fila de revisão, origem bancária, reversão e restauração |
| [src/services](src/services) | Leitura, gravação e compartilhamento de arquivos no dispositivo |
| [src/ui](src/ui) e [src/utils](src/utils) | Componentes visuais, gráficos, datas e formatação |
| [tests](tests) e [workflow de validação](.github/workflows/quality.yml) | Testes de domínio e SQLite em Node, com verificação de tipos na integração contínua |

As decisões técnicas começam no [ADR-001](docs/ADR-001-data-boundaries.md). A importação evoluiu do [CSV da conta](docs/ADR-002-nubank-import.md) para [lotes e aprendizado](docs/ADR-003-batches-and-learning.md), [histórico e reversão](docs/ADR-004-import-history-rollback.md) e [revisão por exceções](docs/ADR-005-smart-review.md).
