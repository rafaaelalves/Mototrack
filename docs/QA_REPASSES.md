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
| Em **Entrada → Entregas**, preencha nome, km e R$ 80. Escolha **Novo turno**, ajuste o período e abra a prévia. Saia sem confirmar. Repita e toque em **Salvar entrada e turno**. | O cancelamento não grava turno nem entrada. Ao salvar, confira uma entrada e um turno quitado com os mesmos km e valor. O perfil de veículo tem salvamento próprio. |
| Comece um turno pelo atalho e, ao receber, escolha **Vincular turno** numa nova entrada. Selecione o turno ativo, confira o fim e salve. | O turno é encerrado uma vez, mantém o histórico e recebe o vínculo integral. |
| Encerre outro turno com ganho de R$ 120. Na nova entrada de R$ 120, escolha **Vincular turno** e selecione esse turno. | O valor correspondente tem prioridade na lista de encerrados. A confirmação quita o turno sem criar outro. |
| Para um depósito agrupado use **Só lançamento**. Abra o detalhe no extrato e divida R$ 200 entre outros dois turnos de R$ 80 e R$ 120 do mês anterior. | Dois turnos quitados e uma entrada de R$ 200 no mês do pagamento. Não há nova receita na data trabalhada. |
| Pelo botão **Turnos**, inicie e encerre outro turno. Informe base de R$ 80, excedente de R$ 15 e adicional de R$ 5. Alterne entre total e parcelas. Confira os recebimentos e crie uma entrada de R$ 60. | O ganho totaliza R$ 100, o caixa aumenta R$ 60 e faltam R$ 40. Tocar duas vezes em salvar deve gravar uma vez. O recebimento não muda a margem. |
| Tente atribuir mais de R$ 40 ao último turno. Depois vincule R$ 40 de uma entrada aprovada no CSV, edite a parcela e desvincule. | O excesso é impedido. O saldo acompanha as alterações. Desvincular mantém o lançamento. Salário e receita única ficam fora das opções. |
| Confira os exemplos de consumo e reserva. Compare reserva vazia e zero com km positivos e os demais dados preenchidos. | Vazio indica estimativa incompleta. Zero permite calcular sem reserva. Os exemplos não preenchem dados automaticamente. |
| Reinicie, exporte e restaure v6. Em base descartável reverta um lote com repasse vinculado. | Vínculos e revisões sobrevivem à restauração. A reversão libera a parcela da entrada revertida e mantém a manual. |

Anote onde precisou procurar uma ação ou redigitar informações. Isso orienta a próxima revisão do fluxo e a prioridade da medição de consumo.
