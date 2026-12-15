# Quanto sobrou neste turno?

**Fase 1 · proposta para revisão em 14/12/2026** · [Roadmap](../../ROADMAP.md) · [Fronteiras do domínio](../../ADR-001-data-boundaries.md)

A primeira entrega depois da estabilização deve permitir que o entregador feche um turno offline e entenda quanto ganhou, quanto estima ter gasto e quanto sobrou por hora e por quilômetro. A [entrega atual](../../RELEASE_CRITERIA.md) continua sendo a Fase 0 com o importador Nubank. A primeira versão de 1A está na [candidata de teste conjunto](../../QA_TURNOS_ANDROID.md).

## Escolhas de produto

O proprietário priorizou **turnos e custos juntos**. Preferiu começar com consumo, preço do litro, reserva por km e gastos específicos. A direção de longo prazo é usar o histórico de abastecimentos e manutenção. O recorte, as regras de cálculo e os exemplos abaixo são propostas para validar antes do desenvolvimento.

| Caminho considerado | Vantagem | Limitação e decisão |
|---|---|---|
| Uma tarifa única por km | Cadastro mais curto | Oculta o efeito do preço do combustível e o valor reservado. Ficou fora da primeira entrega. |
| **Parâmetros por veículo + gastos do turno** | Funciona no primeiro dia e permite conferir cada parcela | Depende de estimativas informadas. Escolhido para começar. |
| Custos medidos pelo histórico | Reflete o uso da moto ao longo do tempo | Precisa de registros confiáveis. Evolução escolhida para depois, com sugestão e aceite explícito. |

## Como o entregador usaria

1. **Configurar uma vez.** Criar um perfil simples de veículo, sem modelo ou valores predefinidos. Informar consumo em km/l, preço por litro e reserva por km para manutenção e desgaste. Explicar a composição de cada parcela. Permitir salvar o perfil incompleto.
2. **Registrar o turno.** Começar agora ou preencher depois. Guardar início e fim com data, veículo, distância de trabalho e ganho bruto informado. Plataforma, estação e número de entregas podem ficar em branco. Incluir ida, volta e retorno vazio feitos a trabalho na distância informada. Excluir deslocamento pessoal e de outro emprego.
3. **Conferir custos.** Associar despesas específicas, como pedágio ou estacionamento, a partir de lançamentos ativos ou digitá-las só no turno. Pedir confirmação inclusive para “sem outros gastos”. A associação usa o lançamento uma única vez. Informar o que falta para fechar a estimativa.
4. **Fechar e consultar.** Mostrar o cálculo, salvar localmente, permitir corrigir e consultar no histórico. A pessoa pode encerrar mesmo sem todos os dados e completá-los depois. Os indicadores incompletos mostram o motivo e o atalho para preencher o campo.

### Exemplo de fechamento

Dados fictícios, sem valores padrão para o usuário. Um turno das 18h às 22h, com 60 km de trabalho, rende R$ 150,00 brutos.

| Componente | Cálculo | Valor |
|---|---|---:|
| Ganho bruto do turno | Total informado, já com adicionais | R$ 150,00 |
| Combustível estimado | 60 km ÷ 30 km/l × R$ 6,00/l | − R$ 12,00 |
| Reserva de manutenção e desgaste | 60 km × R$ 0,15/km | − R$ 9,00 |
| Pedágio vinculado | Uma despesa de R$ 5,00 | − R$ 5,00 |
| **Margem estimada** | **R$ 150,00 − R$ 26,00** | **R$ 124,00** |
| Margem por hora | R$ 124,00 ÷ 4 h | R$ 31,00/h |
| Margem por km | R$ 124,00 ÷ 60 km | R$ 2,07/km |

Mostrar “Margem estimada após combustível, reserva e gastos do turno”. A margem pode ser negativa. Aluguel fixo, financiamento, seguro, impostos e outros custos fixos ficam fora deste cálculo inicial. O resumo deve indicar essas exclusões para quem usa moto alugada ou financiada.

## Contrato da primeira entrega

| Dado ou evento | Regra proposta |
|---|---|
| Tempo | Usar a duração transcorrida entre início e fim, incluindo espera. Guardar os instantes e a data local de início para o histórico. Permitir atravessar a meia-noite. Fim anterior ou igual ao início impede concluir com horários inválidos. |
| Ganho | Aceitar o total bruto da atividade, incluindo garantia e adicionais uma única vez. O pagamento pode ocorrer depois. Salário e receita avulsa ficam fora. Um turno sem ganho pode registrar zero explicitamente. |
| Cálculo | Combustível = km de trabalho ÷ consumo × preço. Reserva = km de trabalho × tarifa. Margem = bruto − combustível − reserva − gastos diretos. Guardar metros e valores monetários em centavos. Preservar precisão das taxas e arredondar cada parcela ao centavo mais próximo, meio centavo para cima, antes da soma. Calcular razões a partir da margem em centavos e arredondar só na exibição. |
| Lacunas | Ausência de informação fica como `null`. Exigir consumo e preço positivos para distância positiva. Aceitar reserva zero apenas por escolha explícita e identificar “sem reserva”. Se faltarem km, ganho, custo necessário ou confirmação dos gastos, mostrar as parcelas conhecidas e “estimativa incompleta”, sem publicar a margem ou seus índices. Com distância explicitamente zero, combustível e reserva por distância valem zero e R$/km fica indisponível. Sem duração válida, omitir R$/h. |
| Caixa | Fechar, editar ou excluir um turno não gera, altera ou exclui `transactions`. Digitar gasto no turno só afeta a margem. Um gasto já lançado é vinculado por ID, com o valor integral em um único turno. Ao associar o mesmo gasto digitado antes, substituir a linha local com confirmação. Impedir reaproveitar o mesmo ID. |
| Dupla contagem | Combustível e manutenção entram pelo cálculo de consumo e reserva. Abastecimento e oficina pagos ficam no extrato financeiro. Não oferecer essas despesas de novo como custos diretos. Se o pagamento do turno já está no extrato, o ganho informado continua exclusivamente operacional. |
| Histórico | Ao fechar, congelar parâmetros, ganho, distância e composição dos gastos. Alterações no perfil valem por padrão para novos turnos. Mostrar a prévia da diferença ao corrigir o próprio turno. Se uma despesa vinculada mudar, for excluída ou revertida, preservar a memória do cálculo, marcar “revisar gasto” e pedir decisão antes de recalcular ou incluir em comparações. |

**Exemplo de conciliação posterior.** O turno fechado em 31/05 pertence a maio. Um repasse em 02/06 pertence ao caixa de junho. Se a entrada já veio do CSV aprovado, o vínculo futuro deve reutilizá-la. O fechamento não deve criar uma segunda receita ou copiar km para o extrato. A primeira entrega dispensa conciliação de repasses, divisão entre turnos e inferência automática a partir de títulos.

### Quando os dados mudam

Estas regras complementam a proposta para que o entregador consiga corrigir erros sem perder o histórico.

- **Taxas do veículo.** Copiar os parâmetros ao iniciar o turno. Se o perfil mudar durante o trabalho, manter a cópia e permitir atualizá-la explicitamente. Para um registro retroativo ou incompleto, apresentar os valores disponíveis e pedir confirmação das taxas aplicáveis à data antes de calcular. Não aplicar a tarifa de hoje silenciosamente ao passado.
- **Gasto elegível.** Oferecer pedágio, estacionamento e outro gasto direto identificado pelo entregador. Para despesas genéricas ou sem categoria, confirmar que pertencem somente àquele turno e estão fora da reserva, do combustível e dos custos fixos. Aplicar a mesma verificação ao gasto digitado. Preservar a categoria financeira original.
- **Revisão pendente.** Manter no histórico o último cálculo com o aviso “revisar gasto”. Suspender o uso desse turno em agregados até a decisão. Permitir aceitar o novo valor de um lançamento ainda elegível, trocar o vínculo, retirar a parcela ou manter o valor anterior como gasto exclusivo do turno, sem vínculo. Mostrar a margem anterior e a proposta, pedir confirmação e só então registrar a correção.
- **Vínculo incorreto.** Liberar a despesa para outro turno ao remover o vínculo ou excluir o turno, preservando o lançamento no extrato. Uma correção anterior guardada no histórico não deve impedir o novo vínculo. Duas associações ativas ao mesmo ID continuam vedadas.

## Limites técnicos e evolução

- Manter Expo, SQLite local e a identidade visual. Separar `WorkShift`, perfil de `Vehicle` e custos do turno das transações existentes. Registrar vínculos explícitos e manter os dados que explicam o cálculo. A forma exata das tabelas, índices e componentes fica para o desenho técnico.
- Usar um cálculo de domínio independente da interface. A função mensal [computePeriodStats](../../../src/domain/transaction.ts) soma todas as fontes de renda e só conhece os km preenchidos em entradas. A margem do turno usa outro conjunto de dados.
- Fazer migração versionada a partir do banco estabilizado. Preservar os IDs, as origens, a fila e o histórico bancário. Não fabricar turnos para lançamentos antigos. Incluir veículos, turnos, parâmetros, gastos diretos, revisões e vínculos em nova versão do backup, mantendo leitura de v1–v4 e avisando que a restauração substitui os dados atuais.
- **Depois da primeira entrega**, registrar abastecimentos com hodômetro, litros e valor. Entre dois tanques cheios, dividir a distância pela soma dos litros adicionados após o primeiro tanque até o segundo, incluindo os abastecimentos parciais. Sem intervalo confiável, manter a configuração manual. Para manutenção, relacionar gastos cobertos e km no mesmo intervalo por veículo, informar período e amostra e permitir aceitar uma nova taxa para os próximos turnos. Nunca descontar de novo o que já entrou na reserva.
- **Decisões posteriores** incluem critérios mínimos de amostra, rateio de custos fixos, pagamentos parciais ou agrupados, garantias por plataforma e tratamento detalhado de pausas. Resolver cada uma antes da respectiva expansão.

## Como saber se a primeira entrega funciona

- [ ] Reproduzir os valores do exemplo em modo avião, fechar e reabrir o app, conferir a decomposição e os mesmos centavos. Repetir com margem negativa e ganho zero.
- [ ] Registrar um turno de 23h a 1h com duração de duas horas. Deixar km em branco, depois informar zero e então um valor positivo. Conferir os três estados e seus denominadores.
- [ ] Alterar preço e consumo do veículo. O turno já fechado conserva os valores anteriores. Novo turno usa os parâmetros atualizados. Uma correção explícita mostra a diferença.
- [ ] Lançar salário, abastecimento, manutenção e repasse no financeiro. A margem do exemplo permanece R$ 124,00. Vincular o pedágio que substitui o gasto digitado, impedir segundo vínculo, testar exclusão e reversão da despesa. Conferir a pendência no histórico, corrigir a associação e reutilizar a despesa em outro turno. O caixa permanece sob controle do extrato.
- [ ] Migrar uma base anterior, exportar e restaurar o novo formato, comparar totais, vínculos e turnos. Simular falha durante a gravação e verificar que o estado anterior permanece íntegro.
- [ ] No Android isolado, pedir a um entregador que registre um turno sem ajuda e explique o que foi ganho, reservado e efetivamente pago. Registrar tempo, campos esquecidos e pontos de confusão, sem coletar dados pessoais.
