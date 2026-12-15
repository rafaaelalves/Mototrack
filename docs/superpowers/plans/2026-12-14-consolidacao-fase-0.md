# Plano de implementação da Fase 0

> Para execução com Superpowers, usar executing-plans. Cada grupo tem verificações próprias.

**Objetivo** — consolidar um candidato técnico do importador e do painel.
**Arquitetura** — manter Expo e SQLite, testar invariantes no núcleo SQL e validar pontos de entrada na interface.
**Base** — [critérios de entrega](../../RELEASE_CRITERIA.md) e [handoff](../../CODEX_HANDOFF.md).

- [x] Recuperação e origem. Testar v1 → CSV recuperado ou misto → v4, conflito de marcador com rollback e reparo de metadados já inconsistentes. Ajustar staging e inicialização. Rejeitar vínculos compartilhados no backup e bloquear reversão ambígua.
- [x] Escopo do extrato. Testar dois lotes, grupos exatos e variantes, rascunhos e regras anteriores. Usar o mesmo conjunto em prévia, classificação e seleção de chaves autorizadas.
- [x] Revisão e recuperação no aplicativo. Conferir seleção assíncrona, comparação, histórico, revalidação individual e cópia prévia restaurável. Testar rótulos, notas e precisão do cadastro e a data de corte dos indicadores.
- [x] Validar suíte, tipos, lint e configuração da variante isolada.
- [ ] Validar os cenários no Android e concluir a análise e atualização das dependências. Os resultados locais ficaram registrados em [CURRENT_STATE](../../CURRENT_STATE.md).
