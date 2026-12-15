# Histórico da tarefa de desenvolvimento · consolidar a Fase 0

**[Teste conjunto de dezembro e turnos](QA_TURNOS_ANDROID.md)** · O proprietário antecipou 1A para testar junto com dezembro. O texto abaixo registra a tarefa anterior. A próxima etapa é conferir o APK combinado, sem integrar branches nem iniciar 1B ou 1C.

**Usar quando a implementação for solicitada.** O planejamento de 14/12/2026 termina na documentação. O objetivo da próxima tarefa é entregar um candidato técnico revisável para validar no Android. A Fase 1 permanece fora desse trabalho.

## Ponto de partida

Repositório [rafaaelalves/Mototrack](https://github.com/rafaaelalves/Mototrack). Esta revisão documental parte do #17 (`docs/codex-handoff`, `af7fd45`), que contém o código do #16 (`8cf7f16`). Localizar a ponta que inclui este plano em `docs/planejamento-margem-turno` ou na branch que o tiver incorporado. Comparar com as refs atuais antes de criar a branch de consolidação.

Ler [AGENTS](../AGENTS.md), [visão](PRODUCT_VISION.md), [estado verificado](CURRENT_STATE.md), [roadmap](ROADMAP.md), [critérios](RELEASE_CRITERIA.md) e os ADRs aplicáveis. Se o checkout estiver limitado a uma branch, conferir as referências remotas e o refspec. Preservar o trabalho local. Se não for possível consultar alguma ref, registrar a limitação.

## Sequência de execução

1. **Base e verificação inicial.** Conferir HEAD, status, PRs abertos e diferença contra `develop`. Conferir por conteúdo o #11 contra #7–10 e por ancestralidade a sequência até #17. Criar branch própria. Usar Node 22 e o lockfile. Registrar testes, tipos, lint, dependências e cobertura real do workflow. Não reaplicar a cadeia de PRs.
2. **Primeira correção.** Transformar os ensaios de [recuperação v1](CURRENT_STATE.md#diagnóstico-do-candidato) em regressões permanentes. Restaurar de fato um v1, processar o CSV com linhas só recuperadas e depois misturadas, validar os metadados, exportar e restaurar v4, reimportar e comparar totais e vínculos. Reproduzir a falha antes da correção. Proteger também bases já inconsistentes e o caso de origem ambígua.
3. **Demais bloqueadores.** Seguir a ordem 0.2 a 0.4 do roadmap e a lista do Gate A. Provar que a cópia anterior é utilizável e que o escopo de cada ação corresponde à prévia. Isolar cada mudança, corrigir e repetir as verificações. Atualizar a documentação só quando o comportamento ou as evidências mudarem.
4. **Candidato.** Verificar Expo/EAS, bundle, prebuild Android e [procedimento isolado](QA_BUILD_ANDROID_NUBANK.md). Vincular o relatório ao commit testado. Se o APK depender de autorização, credencial ou ambiente indisponível, registrar o impedimento e manter o Gate B pendente.
5. **Entrega.** Informar branch, commit, PR para revisão ou diff, relação com os PRs existentes, comandos e resultados, falhas restantes e sessão de QA necessária. Registrar a evidência em [CURRENT_STATE](CURRENT_STATE.md). Separar melhorias opcionais. Integração, fechamento de PRs e lançamento dependem do proprietário.

## Pedido curto para iniciar a próxima etapa

> Leia AGENTS.md e docs/CODEX_HANDOFF.md com as referências. Execute a consolidação da Fase 0 e do importador até concluir o Gate A. Comece pela recuperação v1 → CSV → v4, preserve dados e branches e valide as correções. Prepare a sessão Android isolada e registre resultados e impedimentos. Não inicie a Fase 1, gere build remota paga, faça merge ou publique uma versão sem minha autorização.
