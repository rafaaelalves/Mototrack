# Visão do produto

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

## Evolução planejada, após a versão estável
- Turnos: duração, plataforma, estação, deslocamento, garantia, adicionais, quantidade de entregas, repasses previstos/recebidos.
- Veículos: próprios/alugados, combustível, manutenção por km/tempo, custos e provisões sem dupla contagem; nenhum perfil pessoal hardcoded.
- Indicadores: ganho líquido por hora/km e turno, região/plataforma/estabelecimento com tamanho de amostra e custos corretamente atribuídos; deslocamento pessoal/trabalho separado.
- Previsões de renda com disponibilidade de turnos e histórico, metas e cenários realistas, não extrapolação indiscriminada por dias corridos.
- Melhorar registro rápido, visualização e exportação; avaliar acesso no PC/Expo Web compartilhando domínio, sem prometer suporte já pronto.
- Explorar integração FZ Companion/telemetria e plataformas apenas quando viabilidade, permissões e valor forem demonstrados. Não depender de integração experimental para concluir a versão atual.

## Questões ainda abertas
Escopo detalhado de contas/cartões, conciliação de faturas/reembolsos, planejamento financeiro ampliado, sincronização, modelo comercial e interface desktop ainda exigem decisão. As fases futuras e ideias não bloqueiam o fechamento da Fase 0 e do importador.
