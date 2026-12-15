# Roadmap do Mototrack

**[Teste conjunto de dezembro e turnos](QA_TURNOS_ANDROID.md)** · Por decisão do proprietário, 0 e 1A seguem juntas para teste em aparelho. A integração continua condicionada ao aceite. Repasses e calibração por abastecimentos ficam para depois.

**Revisão de 14/12/2026** · [Estado verificado](CURRENT_STATE.md) · [Visão de produto](PRODUCT_VISION.md) · [Critérios de entrega](RELEASE_CRITERIA.md)

**Agora**, o entregador precisa conseguir restaurar seus dados, revisar um extrato grande e confiar nos totais. **Depois**, deve conseguir encerrar um turno e entender a margem estimada. A análise por turno depende de um histórico confiável.

## Ordem das entregas

| Etapa | Resultado para o entregador | Quando avançar |
|---|---|---|
| **0 · Em revisão** | Recuperar o banco e importar um extrato com controle sobre cada decisão | Candidato técnico aprovado, cenários críticos no Android conferidos e integração autorizada pelo proprietário |
| **1A · Em teste** | Fechar o turno com custos da moto, gastos específicos e margem estimada em R$, R$/h e R$/km | Explicar cada parcela, preservar o histórico, funcionar offline e evitar dupla contagem |
| **1B · Em validação** | Conferir o que foi ganho, recebido e continua pendente | Conciliar repasses parciais ou agrupados sem duplicar entradas, inclusive entre meses |
| **1C · Evolução desejada** | Ajustar estimativas com consumo e manutenção reais do veículo | Medições confiáveis por veículo, período e amostra visíveis, atualização consentida e sem reescrever turnos fechados |
| **2 · Decisões** | Comparar turnos semelhantes e planejar a renda | Mostrar cobertura, amostra e incerteza. Validar as projeções em períodos já encerrados |
| **3–4 · Exploração** | Facilitar acesso aos dados e reduzir digitação | Demonstrar demanda, viabilidade técnica, permissões e benefício antes de assumir cada integração |

O primeiro uso de 1A indicou preferência por partir do lançamento. Priorizamos o vínculo em 1B e incluímos exemplos para os custos. A medição com abastecimentos fica em 1C. Datas de lançamento dependem das evidências de cada etapa.

## Fase 0 · Entregar o candidato que já existe

Os PRs #7–10 propuseram migração, backup, indicadores e projeção. O #11 os consolidou. Os #12–16 acrescentaram o importador em sequência e o #17 registrou a continuidade. O [mapa de PRs](CURRENT_STATE.md) separa o que foi incorporado a `develop` do que está em avaliação.

A ordem abaixo prioriza a preservação dos dados. Cada item deve produzir um conjunto pequeno de mudanças e uma prova de que o cenário passou. Os critérios detalhados ficam em [RELEASE_CRITERIA](RELEASE_CRITERIA.md).

| Ordem | Trabalho | Evidência para concluir |
|---|---|---|
| 0.1 | Confirmar a base cumulativa, reproduzir as falhas e registrar o estado inicial de testes, tipos, lint e dependências | Diff revisável, sem reaplicar PRs antigos. Registro dos comandos no commit em análise |
| 0.2 | **Recuperar e preservar dados** ao migrar, restaurar v1, reimportar e gerar v4. Verificar a cópia anterior ao primeiro lote e impedir reversão de origem ambígua | Lotes íntegros nos casos puro e misto, cópia recuperável e zero alteração de manuais ou vínculos protegidos |
| 0.3 | **Respeitar a escolha de extrato** ao classificar, lembrar regras, comparar, aprovar e desfazer | Dois lotes com a mesma loja, prévia igual ao conjunto alterado, conflito revalidado e histórico inteiro acessível |
| 0.4 | Conferir cadastro, painel e fluxo de revisão com dados conhecidos | Distância e notas preservadas, projeção coerente, resumo e totais conciliados antes e depois da aprovação |
| 0.5 | Fechar o candidato técnico, validar a variante isolada e realizar uma sessão Android | Evidências dos Gates A e B, identificação do APK e pendências visíveis. Gate C sob decisão do proprietário |

**Primeiro trabalho de código, quando autorizado** — seguir o [brief de consolidação](CODEX_HANDOFF.md). Começar pelo ciclo “restaurar v1 → reimportar → gerar e restaurar v4”. O problema também pode impedir as cópias prévias exigidas pela aprovação, pelo cancelamento e pela reversão. Adiar novos bancos, regras universais de comerciantes, cartões e mudanças de arquitetura.

## Fase 1 · Quanto sobrou pelo trabalho?

### 1A · Turno e custos na mesma entrega

O proprietário escolheu receber uma **primeira estimativa de margem** já no registro de turnos. O [desenho para revisão](superpowers/specs/2026-12-14-margem-por-turno-design.md) detalha as regras, lacunas e testes.

- Configurar consumo em km/l, preço do litro e reserva por km. Registrar o turno, os km trabalhados, o ganho bruto e os gastos específicos.
- Explicar a conta no fechamento e guardar as premissas usadas. Um turno de R$ 150 com R$ 12 de combustível, R$ 9 de reserva e R$ 5 de pedágio deixa **R$ 124 de margem estimada**. Um abastecimento pago aparece no caixa uma vez.
- Medir em teste acompanhado se a pessoa consegue fechar o turno sem ajuda, identificar valores estimados e reconhecer o que falta. Anotar o tempo e os campos que geram retrabalho. Preservar a experiência offline.

### 1B · Repasses e composição dos ganhos

[Validar em aparelho](QA_REPASSES.md) o caminho de entrada para turno e o caminho de turno para recebimento. O detalhamento opcional soma base, excedentes e adicionais. Um depósito de R$ 200 que cobre turnos de R$ 80 e R$ 120 deve acrescentar exatamente R$ 200 ao caixa. Conferir também parcelas entre meses. O proprietário confirmou que recebe uma entrada por turno. Priorizar a gravação conjunta na tela do lançamento. Validar se o cadastro aproveita km e valor sem redigitação. Manter o rateio para exceções.

### 1C · Aprender com o uso do veículo

Registrar abastecimentos e manutenção por veículo próprio ou alugado. Calcular consumo entre tanques completos, lidar com abastecimentos parciais e acompanhar revisões por km ou tempo. Comparar custo observado e estimado para sugerir novos parâmetros. Exibir o intervalo usado e manter a escolha manual quando faltarem dados. Avaliar aluguel, custos fixos e lucro econômico separadamente.

## Depois da Fase 1

- **Fase 2.** Comparar margem por hora e km por plataforma, região, estação e faixa horária. Distinguir retorno vazio, ida e volta ao trabalho e uso pessoal. Começar com o resumo do próprio entregador. Comparações precisam de amostra e cobertura de custos suficientes. Propor metas com cenários conservador, base e favorável a partir da disponibilidade e dos turnos realizados.
- **Fase 3.** Aprimorar atalhos a partir do tempo de registro observado. Explorar exportação CSV e acesso pelo computador com domínio compartilhado. Validar restauração e persistência em cada plataforma antes de anunciar suporte.
- **Fase 4.** Investigar FZ Companion, telemetria e plataformas de entregas somente com interfaces permitidas, benefício demonstrável e adesão voluntária.

**Fora do compromisso atual** — contas e cartões, faturas, estornos, OFX, outros bancos, sincronização, modelo comercial e aplicativo financeiro generalista. Reavaliar gestão de regras, nomes alternativos de lojas e categorias personalizadas se o uso mostrar correções repetidas. A separação dos dados pessoais permanece conforme o [ADR-001](ADR-001-data-boundaries.md).

## Como manter o plano

Atualizar [CURRENT_STATE](CURRENT_STATE.md) quando houver código, integração ou teste novo, com commit e origem da evidência. Registrar ali se algo foi reproduzido, relatado ou ainda precisa de teste. Atualizar este roadmap quando mudar a prioridade ou o resultado esperado. Marcar critérios em [RELEASE_CRITERIA](RELEASE_CRITERIA.md) somente com evidência da versão avaliada.
