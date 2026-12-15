# Instruções permanentes para agentes — Mototrack

## Antes de alterar
- Leia [visão do produto](docs/PRODUCT_VISION.md), [estado atual](docs/CURRENT_STATE.md), [roadmap](docs/ROADMAP.md), [critérios de entrega](docs/RELEASE_CRITERIA.md) e os ADRs aplicáveis. Para a primeira tarefa de consolidação, use [CODEX_HANDOFF](docs/CODEX_HANDOFF.md).
- Confirme HEAD, branch, dependências, PRs e divergências reais. A branch padrão master não é necessariamente a versão mais avançada; não ignore trabalho não integrado.
- Considere o código, os testes, os resultados observados e as decisões registradas; não presuma que documentação ou CI comprovam funcionamento no Android. Em conflitos de produto, explicite a divergência e preserve decisões confirmadas.

## Modo de execução
- Trabalhe para entregar a funcionalidade solicitada, não apenas para produzir plano, auditoria, documentação ou novos diagnósticos. Após planejar, implemente, execute verificações, corrija e repita até cumprir os critérios ao alcance do ambiente.
- Congele o escopo da tarefa. Resolva bloqueadores e regressões; registre melhorias opcionais no backlog. Não reescreva a arquitetura sem necessidade demonstrada.
- Tome decisões técnicas reversíveis autonomamente; agrupe dúvidas e intervenções humanas. Pare por conclusão verificável ou impedimento demonstrável, não por uma etapa intermediária arbitrária. Nunca invente testes executados.
- Trabalhe em branch própria, preserve alterações do proprietário, não faça force-push, não apague branches nem integre develop/master sem autorização expressa e QA aplicável. Prefira PRs revisáveis, sem duplicar patches de PRs cumulativos.
- Ao terminar, entregue commit/branch, resumo, comandos e resultados, critérios atendidos, riscos e somente a validação humana indispensável. Atualize a documentação de continuidade quando houver mudança real de estado.

## Produto, dados e segurança
- Mototrack é controle operacional e rentabilidade de entregas, mobile/offline-first. Um aplicativo financeiro geral e o estudo Financas_Pessoais são separados. Não incorporar dados ou necessidades pessoais como valores fixos do produto.
- Preserve o banco existente, transações, backups legados e identidade visual. Migrações versionadas, restauração atômica, cópia de recuperação verificada, valores em centavos, distância/tempo desconhecidos não equivalem a zero.
- Diferencie receita fixa, variável e avulsa, resultado registrado versus saldo bancário, custo provisionado versus desembolso, turnos versus transações versus repasses. Não conte salário como renda operacional nem duplique custos.
- Importação local, consentimento explícito, deduplicação conservadora, vínculo de origem, nenhuma criação de transação durante classificação. Não modificar/apagar transações manuais ao mesclar/reverter.
- Nunca versionar CSV real, backup pessoal, credenciais, dados bancários ou identificadores de clientes. Use fixtures sintéticas. Não introduza cloud, login ou sincronização sem decisão de produto.
- Use a variante Android isolada preview-test para QA; não sobrescreva/desinstale o aplicativo principal. Não acione builds remotas pagas nem use credenciais sem autorização; não confunda configuração válida com APK gerado.

## Verificações
Ambiente existente: Node 22 (CI), Expo SDK 54, React Native, TypeScript e SQLite. Use lockfile.
- npm ci
- npm run test:unit
- npm run typecheck
- npm run lint (registre baseline e falhas; não esconda regressões)
- Para candidatas, siga docs/QA_BUILD_ANDROID_NUBANK.md. Exija Expo Doctor, expo install --check, auditorias, bundle e prebuild Android isolado em checkout descartável com verificação do applicationId. Não solicite build remota sem autorização.
- Não invente cobertura do Android a partir do SQLite/Node. Diferencie falhas do ambiente, defeitos do código e verificações não executadas.
