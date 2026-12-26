# Visão do produto

## Dois usos do mesmo registro
Quem quer só organizar o mês deve conseguir lançar uma compra e entender quanto sobrou sem cadastrar moto ou turno. Quem trabalha com entregas precisa também separar o dinheiro recebido da margem estimada pelo trabalho. Entregas é a visão inicial. Pessoal simplifica a apresentação no mesmo aparelho. Cada pessoa usa sua própria instalação. Os dados permanecem locais.

Estado: consolidação de decisões e propostas em 14/12/2026; aberta a complementos do proprietário. Este documento não anuncia funcionalidades prontas.

## Propósito e público
Mototrack ajuda entregadores a registrar receitas, despesas e quilometragem e entender se sua operação compensa. Deve evoluir de um controle mensal de lançamentos para uma ferramenta de gestão de turnos, veículos, custos e rentabilidade. Deve servir a quem trabalha exclusivamente com entregas e a quem combina entregas com trabalho fixo ou outras fontes de renda.

## Decisões a preservar
- Aplicativo mobile, com operação offline, persistência SQLite, exportação e restauração confiáveis. Interface simples, visual e prática; preservar a identidade atual e não exigir cadastro de informações desnecessárias.
- Separar receitas de entregas, salário e avulsas; salário pode aparecer no controle financeiro, mas não deve inflar rentabilidade/projeções operacionais.
- Resultado de lançamentos não é saldo bancário. Custos efetivamente pagos não são reservas futuras. Desconhecido não é zero. Ver ADR-001.
- O estudo pessoal Financas_Pessoais e a ideia de um aplicativo financeiro generalista são independentes. Não transplantar informações privadas, nem converter Mototrack automaticamente em um gerenciador bancário universal.
- Dados do Nubank entram por CSV local da conta, com revisão e conciliação; nada deve virar receita/despesa antes de aprovação explícita. Não exigir identificadores bancários em lançamento manual.

## Importador: experiência desejada (feedback de novembro)
Ao importar extratos extensos, o aplicativo deve analisar primeiro, destacar exceções e permitir confirmar os itens prontos em lote. Revisão individual é opcional para itens sem conflito, disponível para qualquer item e obrigatória quando a resolução é ambígua. O usuário deve poder adiar decisões e retomá-las sem perder categorias.
- Comparar duplicatas com lançamentos existentes; mesclar preservando o manual, adicionar como novo por decisão explícita ou não importar.
- Classificar semelhantes com regra conservadora e opção de usar apenas neste extrato ou lembrar nas próximas importações; histórico consistente sugere categorias/nomes, conflito não é resolvido por chute. Variantes de nomes de estabelecimento (exemplo sintético: Loja A Centro / Loja A Norte) devem ser avaliadas sem misturar comerciantes diferentes.
- Não contabilizar com motivo compreensível (entre contas próprias, fatura já contabilizada, outro movimento sem impacto). Pix para terceiros não é automaticamente transferência própria.
- Permitir cancelar pendências, consultar histórico e reverter somente lançamentos importados elegíveis; nunca destruir manual por coincidência.

### Intenção de UX que motivou o PR #16
O usuário não quer confirmar centenas de despesas uma por uma. Classificar em massa deve preparar os itens sem conflito; confirmar a inclusão é uma ação final explícita sobre o conjunto mostrado, com possibilidade de voltar e revisar. Não confundir isso com importar sem consentimento. Os antigos interruptores permanentes “Aplicar às semelhantes” (ação definitiva em lote) e “Lembrar decisão” (regra futura) pareciam redundantes: remover essa carga mental e apresentar apenas opções contextuais úteis, com escopo do extrato e alcance futuro claros.
Mesclar é conciliar origens, não substituir dados manuais. Preservar título, categoria, observações, valor, data e quilometragem do registro existente; mostrar descrição bancária em área própria e permitir desfazer o vínculo. “Adicionar como novo” é alternativa deliberada; “Não importar” não exclui o original e deve poder ser reaberto.
O aprendizado também deve ajudar o cadastro manual: ao digitar um nome já utilizado, sugerir título e categoria anteriores, sem gravar automaticamente. A origem da categoria e o tipo de receita devem permanecer claros. O identificador bancário não é uma obrigação do cadastro manual. A existência de regras futuras não elimina a necessidade de verificar possíveis duplicatas.

## Prioridade escolhida em 14/12/2026

Depois da estabilização, **a primeira entrega reunirá turnos e custos** para responder quanto sobrou pelo trabalho. O proprietário escolheu estimar combustível pelo consumo e pelo preço do litro, reservar um valor por km e atribuir os gastos específicos do turno. A direção de longo prazo é calibrar essas premissas com abastecimentos e manutenção registrados por veículo.

O [desenho de margem por turno](superpowers/specs/2026-12-14-margem-por-turno-design.md) propõe os limites do primeiro fechamento, um exemplo calculado e critérios de aceite. O [roadmap](ROADMAP.md) organiza as entregas seguintes. Detalhes de implementação e a ordem entre repasses e calibração seguem em revisão.

## Evolução planejada, após a versão estável
- Turnos: duração, plataforma, estação, deslocamento, garantia, adicionais, quantidade de entregas, repasses previstos/recebidos.
- Veículos: próprios/alugados, combustível, manutenção por km/tempo, custos e provisões sem dupla contagem; nenhum perfil pessoal hardcoded.
- Indicadores: ganho líquido por hora/km e turno, região/plataforma/estabelecimento com tamanho de amostra e custos corretamente atribuídos; deslocamento pessoal/trabalho separado.
- Previsões de renda com disponibilidade de turnos e histórico, metas e cenários realistas, não extrapolação indiscriminada por dias corridos.
- Melhorar registro rápido, visualização e exportação; avaliar acesso no PC/Expo Web compartilhando domínio, sem prometer suporte já pronto.
- Explorar integração FZ Companion/telemetria e plataformas apenas quando viabilidade, permissões e valor forem demonstrados. Não depender de integração experimental para concluir a versão atual.

## Questões ainda abertas
Escopo detalhado de contas/cartões, conciliação de faturas/reembolsos, planejamento financeiro ampliado, sincronização, modelo comercial e interface desktop ainda exigem decisão. As fases futuras e ideias não bloqueiam o fechamento da Fase 0 e do importador.
