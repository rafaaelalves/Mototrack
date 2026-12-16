# Diário da moto · teste Android da Fase 1C

A branch `feat/phase1-veiculo` parte de [ad72b88 do PR #20](https://github.com/rafaaelalves/Mototrack/pull/20). O roteiro abaixo é para execução em aparelho. Registre commit, APK, versão do Android e resultados. Use os valores fictícios apenas em base descartável.

## Antes de instalar

Exporte uma cópia v6 legível fora do app e guarde-a separada. Anote caixa, turnos, repasses e pendências da importação. Siga o [procedimento Android](QA_BUILD_ANDROID_NUBANK.md) na branch acima com o perfil `preview-test`. Confirme `com.rafah_as9.mototrack.test`. Interrompa se o Android pedir para remover a instalação anterior ou substituir o aplicativo principal.

Atualize o Mototrack (Teste) preservando os dados. A migração v6 → v7 mantém o histórico e começa com o diário vazio. O app anterior pode recusar banco e backup v7. Restaurar um backup substitui a base inteira. Os formatos v1 a v6 continuam legíveis e deixam o diário vazio.

## Como medir em modo avião

Em **Turnos**, escolha ou cadastre a moto e abra **Abastecimentos e manutenção**. A leitura é a quilometragem total do painel em km inteiros. Registre os litros com até três casas decimais e o valor total pago. O diário é independente do extrato. Se a compra já está no extrato, basta preencher a medição. Se precisa contabilizar uma despesa ausente, lance-a uma única vez no caixa.

| Ação na mesma moto, em ordem | Resultado esperado |
|---|---|
| Cadastre o perfil com 30 km/l e R$ 6/l. Salve um turno e anote a margem. Complete o tanque aos 10.000 km. | O primeiro tanque estabelece o início da medição. Ainda não há consumo observado. |
| Aos 10.100 km registre 3 L por R$ 18 como parcial. Aos 10.320 km complete com 7 L por R$ 42. | O período mostra 320 km, 10 L e 32 km/l. Os R$ 60 pagos equivalem a R$ 0,188/km arredondados. O perfil estima R$ 0,20/km. |
| Aos 10.400 km acrescente 2 L por R$ 14 sem encher. | O preço mais recente passa a R$ 7/l. Consumo e custo medidos permanecem iguais até completar novamente. |
| Aceite somente o consumo. Inicie outro turno e compare os dois. | O novo usa 32 km/l e mantém o preço de R$ 6/l. O anterior preserva a margem e as taxas salvas. |
| Registre óleo aos 10.400 km por R$ 90 com intervalo de 3.000 km. Cadastre outro serviço de R$ 300 a cada 10.000 km. | Reserva sugerida de R$ 0,06/km. A próxima troca de óleo aparece aos 13.400 km. Um prazo anterior também dispara o aviso ao abrir o diário. |
| Repita a troca de óleo em outra leitura, usando o mesmo nome e intervalo. | A sugestão usa a última troca. O registro anterior continua no histórico. Serviços sem intervalo em km ficam fora da soma. |
| Marque que pulou um abastecimento e registre um tanque cheio. | O cálculo recomeça nesse tanque. Se a leitura for parcial, a referência será o próximo tanque cheio. O histórico é preservado. |
| Corrija e exclua um registro, troque de veículo, reinicie e confira o extrato. | Medições separadas por moto. O caixa e os parâmetros aceitos continuam iguais. |
| Em base descartável, exporte e restaure v7. Depois confira o aviso ao selecionar uma cópia v6. | A v7 preserva o diário e os [repasses](QA_REPASSES.md). A restauração v6 avisa que removerá o diário. |

O custo medido representa todos os trajetos da moto no intervalo, inclusive os pessoais. O turno usa apenas a distância de trabalho informada. A reserva é uma estimativa dos serviços cadastrados. Para moto alugada, inclua só os gastos sob sua responsabilidade. O aluguel e os custos fixos continuam fora da margem. Os avisos de revisão dependem da data e da última leitura do diário, sem notificações em segundo plano.
