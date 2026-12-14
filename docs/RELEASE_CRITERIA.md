# Critérios de entrega — Fase 0 + importador Nubank

Estado inicial: candidato ainda não validado no Android. Estes são critérios propostos para concluir a tarefa, não um atestado de aprovação.

## Gate A — candidato técnico (responsabilidade do agente)
- [ ] Branch consolidada e revisável, baseada no trabalho cumulativo, sem regressões/perda de alterações. PR descreve relação com #7–16; sem merge automático.
- [ ] npm ci, npm run test:unit, npx tsc --noEmit e npm run lint executados (ou bloqueio ambiental demonstrado). Nenhuma falha bloqueadora de código conhecida; baseline não é autorização para ocultar falhas relevantes.
- [ ] Testes cobrem migrações 0/1/2/3→4, banco novo, versão futura rejeitada, integridade, compatibilidade de backup v1–v4, rollback atômico e cópia verificada. Falhas deixam estado anterior intacto.
- [ ] Dashboard preserva todos os valores/categorias; salário/avulsas não extrapolados como entregas, não projeta saldo bancário fictício, não presume rentabilidade por km desconhecido.
- [ ] Parser local da conta Nubank valida CSV e rejeita fatura incompatível, IDs conflitantes e entradas inválidas sem escrita parcial; reimportação/intervalos sobrepostos não duplicam.
- [ ] Revisão: pendências completas, categorias persistidas ao adiar, classificação em massa conservadora, regras explícitas, análise sem criar lançamentos, comparação e resolução de duplicatas, ações de não contabilizar justificadas.
- [ ] Confirmação de prontas é transacional, revalida prévia, aborta se candidatos mudarem; mesclar/desfazer não altera original; adicionar como novo exige confirmação. Cancelamento e reversão preservam manuais e bloqueiam transações editadas ou sem prova de origem.
- [ ] Configuração Expo/EAS preview-test verificada, identificador isolado do app principal; bundle/build verificado quando ambiente permite. Nenhum gasto remoto ou credencial sem autorização.
- [ ] Procedimento de QA único abaixo, resultados e limitações documentados, nenhum bloqueador resolvível deixado como simples tarefa futura.

### Regressões dirigidas recuperadas da conversa do importador
- [ ] Classificação “Só neste extrato” restringe contagem, exemplos e gravação ao lote selecionado; nenhum outro lote é alterado. “Lembrar nas próximas” salva somente regras autorizadas, não substitui escolhas manuais e não aprova movimentos. Teste com duas importações abertas e nomes iguais/variantes.
- [ ] Reimportar após restauração de backup v1 contendo marcador legado: linhas recuperadas entram em lote válido, contagens e intervalo corretos inclusive quando não há linhas novas; exportar e restaurar v4 sem referências órfãs. Não vincular dados conflitantes silenciosamente.
- [ ] Abrir e trocar rapidamente itens/arquivos; a comparação corresponde à seleção atual, inclusive quando há vários candidatos ou somente coincidência interna do CSV. Todos os registros do histórico são alcançáveis, inclusive acima dos limites de consulta. Reabrir exclusões e desfazer mesclagens sem alterar manuais.
- [ ] Categorias e motivos exibidos com rótulos humanos; controles contextuais, confirmação em lote e resumo fiel. Não confundir classificar/guardar, conciliar e confirmar criação de lançamento.
- [ ] Reavaliar vulnerabilidades de dependências do baseline atual (o npm ci inicial de novembro relatou 64); documentar alcance, corrigir riscos bloqueadores de release e preservar compatibilidade Expo, sem atualização forçada em massa.

## Gate B — QA Android (uma sessão consolidada, com aparelho/ambiente apropriado)
Use dados sintéticos e a variante Mototrack (Teste). Exporte backup externo verificado da instalação de teste e do app principal antes de qualquer operação relevante; não desinstale ou sobrescreva o principal. Confirme identificador antes de instalar. A atualização da variante de teste pode migrar seu próprio banco. Não use o único banco real para validar operações destrutivas.

1. Instalação nova: iniciar, registrar/editar/excluir lançamento, fechar/reabrir e conferir persistência. Testar upgrade de banco legado/v3 em ambiente controlado, versões incompatíveis e dados preservados; complementar casos de falha com testes automatizados.
2. Dashboard: mês atual/anterior, receita fixa/entregas/avulsa, categorias diversas, km ausente, resultado e projeção. Conferir somas e rótulos com valores conhecidos.
3. Importar CSV sintético com mais de 100 linhas, entradas/saídas, nomes semelhantes, categorias desconhecidas, transferências próprias, pagamentos de fatura, coincidências manuais e duplicatas internas. Conferir grupos, contadores, navegação/scroll, responsividade; nada entra nos totais antes de aprovação. Reimportar o arquivo e um intervalo sobreposto; rejeitar CSV inválido/de cartão.
4. Adiar/retomar categoria, classificar semelhantes com e sem regra futura, testar conflito de histórico e sugestões no cadastro manual; nenhuma classificação lança transação.
5. Mesclar duplicata com manual, confirmar título/categoria/valor/observações/km originais preservados e sem duplicação. Desfazer vínculo, adicionar como novo com confirmação e não importar; conferir totais, motivos e origem bancária separada no detalhe da transação; reabrir item não importado e confirmar que volta à fila.
6. Aprovar prontas em lote após prévia e conferir somas; exceções continuam pendentes. Não contabilizar transferência própria/fatura já registrada; não omitir Pix de terceiros automaticamente.
7. Cancelar pendências e reimportar; testar histórico de lote concluído/cancelado, prévia e reversão de lançamentos elegíveis, preservando manuais, mesclados e editados. Verificar reimportação após reversão.
8. Exportar/restaurar v4 na instalação de teste, conferir filas, regras, vínculos, eventos, totais; restaurar backups sintéticos legados v1/v2/v3; conferir avisos de substituição/limitações, cópia externa e persistência após reinício.
9. Registrar build/commit, aparelho/versão Android, cenário, esperado/observado, PASS/FAIL/BLOCKED. Agrupar falhas e retornar ao agente para correção dirigida, sem repetir cenários não afetados salvo regressão necessária.

Referências detalhadas: QA_INTEGRACAO_PHASE0.md, QA_BUILD_ANDROID_NUBANK.md (branch e versão históricas), QA_NUBANK_REVIEW_FLOW.md e ADR-001 a ADR-005. Em conflito de UX, ADR-005 representa a proposta mais recente; confira código e teste.

## Gate C — integração e lançamento
- Gate A aprovado e Gate B aprovado nos cenários críticos de integridade e uso. Falhas cosméticas não bloqueiam salvo impacto de uso; registrar backlog.
- Proprietário aprova integração em develop e eventual release em master após revisão, com estratégia de backup e atualização. Não fechar PRs sobrepostos antes de verificar equivalência e autorização.
- Se ambiente/credenciais/aparelho impedirem Gate B, entregue o candidato técnico com o bloqueio explícito; não declare produção pronta. Nada de iniciar Fase 1 para contornar um bloqueio de release.
