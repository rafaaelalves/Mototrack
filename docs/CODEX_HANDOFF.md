# Primeira tarefa do Codex — consolidar e entregar

Repositório: rafaaelalves/Mototrack. Branch inicial: docs/codex-handoff (base feat/nubank-smart-review). Este arquivo é um brief executável para o primeiro trabalho, a ser revisado/complementado pelo proprietário antes de iniciar.

## Objetivo
Concluir tecnicamente a Fase 0 e o ciclo atual do importador Nubank, preparando uma versão candidata a lançamento. Não começar um app novo, não reescrever a arquitetura sem justificativa, não expandir para as fases futuras. O problema a evitar é progresso contínuo sem entrega utilizável.

## Execução
1. Ler AGENTS.md, PRODUCT_VISION.md, CURRENT_STATE.md, ROADMAP.md, RELEASE_CRITERIA.md e ADRs/QA relevantes. Verificar refs/PRs #7–16, ancestrais e diffs; não presumir que master é atual. Se o ambiente cloud não tiver refs/PRs remotos, use a árvore cumulativa disponível, registre o limite e não invente confirmação.
2. Criar branch de consolidação própria a partir do handoff, preservando as outras. Reconciliar alterações realmente ausentes, verificar código e rodar baseline. Não encerrar após análise.
3. Resolver os bloqueadores da Fase 0 e do importador com os critérios do Gate A, incluindo as verificações dirigidas de CURRENT_STATE e as regressões recuperadas da conversa em RELEASE_CRITERIA; testar, corrigir e repetir dentro do ambiente disponível. Preserve regras de domínio, backup/schema v4, fluxo de revisão e dados. Priorize integridade e uso real sobre aperfeiçoamentos opcionais.
4. Verificar Expo/EAS preview-test, preparar candidato e procedimento consolidado de Gate B. Se não puder gerar APK por ambiente, credencial ou autorização, deixe os comandos e o impedimento exato; não afirme que o APK foi construído.
5. Atualizar CURRENT_STATE e ROADMAP com resultados reais, não criar documentos de status redundantes. Entregar branch/commit e PR pronto para revisão (ou descrição/diff se a ferramenta não puder abrir PR). Não integrar develop/master nem fechar PRs existentes.

## Saída esperada
- candidato técnico, não apenas auditoria/plano;
- lista de verificações com comandos, resultados e falhas residuais;
- roteiro de uma sessão Android e instrução de build isolada;
- critérios atendidos e não atendidos, riscos e decisões pendentes;
- melhorias não essenciais no backlog, sem expandir escopo;
- intervenção humana somente para bloqueios reais, autorização ou decisão relevante.

## Prompt curto para colar
> Leia AGENTS.md e docs/CODEX_HANDOFF.md integralmente, incluindo os documentos referenciados. Execute a tarefa de consolidação da Fase 0 e do importador Nubank até entregar o candidato técnico previsto no Gate A. Não encerre apenas com auditoria ou plano. Preserve dados, branches e escopo; rode e corrija os testes, prepare o QA Android e registre evidências e impedimentos reais. Não faça merge nem release sem minha aprovação.
