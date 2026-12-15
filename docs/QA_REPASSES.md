# Conferir turnos e recebimentos no Android

Use `feat/phase1-repasses`, baseada no [PR #19](https://github.com/rafaaelalves/Mototrack/pull/19). Inclui a revisão do estorno de dezembro e os turnos da versão anterior. Registre o commit, o APK e o resultado observado. Os cenários abaixo são verificações pendentes em aparelho.

## Preservar a instalação

1. Exporte o backup atual do Mototrack (Teste) para fora do app e guarde a cópia intacta. Anote totais, turnos, versões e pendências.
2. Siga o [procedimento Android](QA_BUILD_ANDROID_NUBANK.md) na branch acima. Use apenas o perfil `preview-test` e confirme `com.rafah_as9.mototrack.test`. Interrompa se o Android pedir para substituir o principal ou desinstalar a versão anterior.
3. Atualize mantendo os dados e confira os totais. A migração v5 → v6 começa sem vínculos. Um turno antigo pode indicar valor pendente mesmo que já exista um depósito. Confira o extrato antes de criar uma entrada.
4. JSON v1 a v5 continuam legíveis. Restaurar substitui toda a base e formatos anteriores à v6 deixam os repasses vazios. A versão anterior pode recusar banco e backup v6.

## Roteiro em modo avião

Use dados fictícios apenas em instalação descartável. No histórico real, use os valores das suas entregas. Verifique também o [estorno de dezembro e a margem](QA_TURNOS_ANDROID.md#1--extrato-de-dezembro).

| Ação | Resultado esperado |
|---|---|
| Abra uma entrada de **Entregas** de R$ 200. Escolha **Novo turno** ao lançar ou **Vincular a um turno** no detalhe e registre um novo turno. Cancele o cadastro do turno. | A entrada permanece uma única vez. O turno cancelado fica fora do histórico. |
| Volte à entrada e registre um turno de R$ 80 do mês anterior. Ajuste início, fim, km, ganho e parcela para esse turno. Vincule os R$ 120 restantes a outro turno de R$ 120. | Dois turnos quitados, uma entrada de R$ 200 no mês do pagamento. Não há nova receita na data trabalhada. |
| Pelo botão **Turnos**, inicie e encerre outro turno. Informe base de R$ 80, excedente de R$ 15 e adicional de R$ 5. Alterne entre total e parcelas. Confira os recebimentos e crie uma entrada de R$ 60. | O ganho totaliza R$ 100, o caixa aumenta R$ 60 e faltam R$ 40. Tocar duas vezes em salvar deve gravar uma vez. O recebimento não muda a margem. |
| Tente atribuir mais de R$ 40 ao último turno. Depois vincule R$ 40 de uma entrada aprovada no CSV, edite a parcela e desvincule. | O excesso é impedido. O saldo acompanha as alterações. Desvincular mantém o lançamento. Salário e receita única ficam fora das opções. |
| Confira os exemplos de consumo e reserva. Compare reserva vazia e zero com km positivos e os demais dados preenchidos. | Vazio indica estimativa incompleta. Zero permite calcular sem reserva. Os exemplos não preenchem dados automaticamente. |
| Reinicie, exporte e restaure v6. Em base descartável reverta um lote com repasse vinculado. | Vínculos e revisões sobrevivem à restauração. A reversão libera a parcela da entrada revertida e mantém a manual. |

Anote onde precisou procurar uma ação ou redigitar informações. Isso orienta a próxima revisão do fluxo e a prioridade da medição de consumo.
