# Rentabilidade e metas · Fase 2

A branch `feat/phase2-rentabilidade` parte de [8bdf602 no PR #21](https://github.com/rafaaelalves/Mototrack/pull/21). O painel abre **Rentabilidade dos turnos** no mês exibido. Em **Turnos → Analisar rentabilidade**, a seleção inicial cobre os últimos 90 dias, incluindo hoje. Escolha **Tudo** para usar o histórico inteiro. O filtro por moto vale para o resumo, a comparação e as metas.

## Como interpretar

O período usa o dia local em que o trabalho começou. O cálculo considera a última versão de cada turno encerrado até agora. Os turnos em andamento e os futuros ficam fora. Um turno incompleto, com gasto vinculado alterado ou com horário sobreposto a outro encerrado aparece para revisão. A sobreposição tira ambos do cálculo, inclusive se um estiver fora do filtro. Abra a pendência para revisar o registro.

A margem subtrai do bruto o combustível estimado, a reserva e os gastos diretos confirmados. As premissas são as gravadas em cada turno. O cálculo independe do recebimento, de salário e de despesas fixas. A taxa por hora divide a margem acumulada pelo tempo total, incluindo espera. A taxa por km usa apenas a margem e os km dos turnos com deslocamento. O uso pessoal fica fora da distância de trabalho.

As comparações exigem pelo menos três turnos válidos e 80% de cobertura por grupo e indicador. Esses limites iniciais evitam destacar amostras muito pequenas. Mesmo acima do limite, a comparação é descritiva. Dias, motos e tipos de entrega podem variar entre grupos. Os grupos aparecem por quantidade de registros. Toque para conferir os turnos. Registros sem a dimensão escolhida continuam acessíveis, sem taxa comparativa.

Para **Planejar margem futura**, informe as horas disponíveis em decimal (1,5 equivale a 1h30) e, opcionalmente, uma meta. A simulação requer seis turnos válidos em três dias distintos ou mais, com ao menos 80% dos turnos selecionados válidos. Calculamos a margem por hora de cada dia de trabalho. Os cenários usam o quartil inferior, a mediana e o quartil superior dessas taxas diárias. Cada dia recebe o mesmo peso. Os resultados podem ficar fora dessa faixa. Os dados digitados são temporários e não geram lançamentos.

A conferência histórica usa o último mês encerrado da seleção que tenha cobertura mínima de 80% e histórico anterior suficiente. Para estimar a margem nas horas válidas desse mês, usa a mediana dos dias anteriores. Só entram na referência turnos iniciados e encerrados antes do mês avaliado. O erro é estimativa menos margem registrada. É uma simulação com registros atuais, inclusive correções posteriores. Para comparar meses, amplie o período.

## Verificação em aparelho

Guarde o backup atual fora do app antes da atualização. Siga o [procedimento Android](QA_BUILD_ANDROID_NUBANK.md) com `preview-test` e confirme `com.rafah_as9.mototrack.test`. Preserve a instalação principal. SQLite e JSON continuam na v7 com campos opcionais nos turnos. Uma versão anterior pode descartar os novos campos ao regravar os dados. Registre commit, APK, aparelho e resultado. Os passos abaixo ainda precisam ser executados no Android.

1. Em modo avião, confira os totais do caixa, o diário da moto e os repasses anteriores. Abra o relatório nos dois pontos de acesso. Confira os filtros e um mês sem turnos.
2. Apenas em base descartável, use três dias distintos de um mês encerrado. Registre em cada dia um turno de uma hora na plataforma A e outro de uma hora na B, sem sobreposição. Em todos use 10 km, 30 km/l, R$ 6/l, reserva de R$ 0,10/km e confirme ausência de gastos extras. Informe bruto de R$ 23 na A e R$ 33 na B.
3. O custo fica em R$ 3 por turno. Confira R$ 150 de margem em 6 horas e 60 km, R$ 25/h e R$ 2,50/km. A comparação deve mostrar R$ 20/h na A e R$ 30/h na B. Para 4 horas disponíveis e meta de R$ 125, os três cenários dão R$ 100 e faltam R$ 25. A meta exigiria 5 horas.
4. Em um mês posterior também encerrado, acrescente um turno de duas horas com margem de R$ 60. Em **Tudo**, para esse conjunto isolado, espere R$ 50 estimados e erro de −R$ 10 na conferência histórica.
5. Altere um gasto vinculado ou deixe um turno incompleto. Confira os contadores, abra a pendência, corrija e confira o recálculo ao voltar. Teste uma sobreposição e um turno cruzando a meia-noite. Uma mudança de repasse deve manter a margem.
6. Em **Região e trajetos**, detalhe 10 km de trabalho com 2 km de ida e volta, 3 km de retorno vazio e 4 km pessoais adicionais. Restam 5 km de trabalho em outros trechos. A margem permanece igual. Uma soma de trechos de trabalho acima de 10 km deve ser bloqueada.
7. Reinicie e restaure um backup de teste em base descartável. Confira regiões, trajetos, revisões, caixa, repasses e diário. Em turnos antigos sem hora local gravada, o agrupamento usa o fuso atual quando a data coincide.
