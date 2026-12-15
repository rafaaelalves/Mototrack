# Mototrack (Teste) · sessão Android da Fase 0

Referência do [PR #18](https://github.com/rafaaelalves/Mototrack/pull/18) em `b90a6ec`. Anote o commit real da build no EAS, o ID da build, o modelo do aparelho e a versão do Android. Se o commit diferir, registre a diferença.

**Antes de instalar**, confira o perfil `preview-test` e o pacote `com.rafah_as9.mototrack.test`. Pare se o Android oferecer atualizar o Mototrack principal. Se já existir uma instalação de teste, exporte e verifique uma cópia externa antes da atualização. Confira primeiro se os registros anteriores sobreviveram. Para os totais abaixo, use uma instalação vazia isolada ou outro aparelho. Não limpe os dados de uma instalação em uso.

## 1 · Compra manual e duas despesas importadas

[Baixar o CSV de cinco linhas](https://raw.githubusercontent.com/rafaaelalves/Mototrack/qa/phase0-aparelho/tests/fixtures/qa-nubank-conta.csv). Guarde o arquivo em Downloads sem editar. Confira os totais no extrato de **maio de 2026**.

1. Cadastre uma despesa de R$ 30,00 em **02/05/2026**, título “Compra de teste”, categoria Outros e observação “QA manual”. Feche e abra o app. Confira os dados.
2. Abra Configurações → Importar e revisar CSV → Selecionar extrato Nubank. Escolha o arquivo. Espere **2 prontas, 1 possível duplicata, 1 sem categoria e 1 sugestão de não contabilizar**. A prévia deve mostrar R$ 28,00 de saídas. O extrato ainda deve ter apenas a compra manual.
3. Na coincidência de R$ 30,00, toque em **Mesclar com este registro**. Confira título, categoria e observação. Restam quatro pendências.
4. Toque em **Importar 2 lançamentos prontos**. Cancele uma vez e confira que nada entrou. Repita e confirme somente R$ 20,00 e R$ 8,00. **Anote o nome da cópia local exibida**. Espere R$ 58,00 em despesas e duas pendências, Pix e fatura.
5. Selecione o mesmo arquivo. Nenhuma linha nova. Feche e reabra o app. Confira os R$ 58,00.
6. No histórico desse lote, use **Verificar reversão das aprovações**. Confirme apenas se mostrar duas elegíveis. Espere R$ 30,00, um manual mesclado, dois inativos e duas pendências. Importe o mesmo CSV mais uma vez. O total deve permanecer igual.

## 2 · Recuperar o estado anterior à aprovação

Em Configurações → Consultar cópias de recuperação, localize o nome anotado no passo 4. A reversão também gera uma cópia, então a mais recente pode ser outra. Use **Compartilhar esta cópia** e confira o arquivo fora do app. Em base exclusivamente sintética, toque em **Restaurar esta cópia**, cancele e verifique que o estado não mudou. Repita e confirme a substituição. Após reiniciar, espere o manual mesclado de R$ 30,00, quatro pendências e duas prontas.

## 3 · Testar volume e isolamento

Use os arquivos em ordem, sem regras prévias para Vitrine. Confira os contadores **do lote selecionado**, não a fila global.

1. [A · 120 linhas](https://raw.githubusercontent.com/rafaaelalves/Mototrack/qa/phase0-aparelho/tests/fixtures/qa-longo-a.csv) deve mostrar 118 sem categoria e duas possíveis duplicatas de R$ 5,50. Em Todas, role até o fim.
2. [B · oito linhas](https://raw.githubusercontent.com/rafaaelalves/Mototrack/qa/phase0-aparelho/tests/fixtures/qa-sobreposto-b.csv) tem duas linhas já conhecidas. Espere seis novas sem categoria com data de 22/06/2026.
3. Alterne rapidamente entre A e B. Em A, selecione Vitrine Norte → Alimentação → **Classificar semelhantes** → **Só neste extrato**. Confirme apenas se a prévia indicar 60. A deve ter 60 prontas, 58 sem categoria e duas possíveis duplicatas. B continua com seis sem categoria. Nenhuma transação criada.
4. Reinicie, reimporte A e B e confira que não surgem novos lotes. Selecione [fatura de cartão](https://raw.githubusercontent.com/rafaaelalves/Mototrack/qa/phase0-aparelho/tests/fixtures/qa-fatura.csv) e [data impossível](https://raw.githubusercontent.com/rafaaelalves/Mototrack/qa/phase0-aparelho/tests/fixtures/qa-data-invalida.csv) separadamente. Ambos devem ser recusados, mantendo fila e totais.

## 4 · Backup legado em base separada

**Restaurar substitui os registros atuais.** Somente em ambiente descartável, importe o [JSON v1 sintético](https://raw.githubusercontent.com/rafaaelalves/Mototrack/qa/phase0-aparelho/tests/fixtures/qa-nubank-backup-v1.json). Selecione o CSV do passo 1. Espere uma despesa de R$ 20,00 com origem recuperada e quatro pendências. Exporte o backup v4, restaure-o, reinicie e selecione o CSV de novo. Confira os mesmos resultados.

## Registrar o teste

Para cada etapa, registre PASS, FAIL ou BLOCKED. Se falhar, anote o último toque, o esperado e o observado antes de continuar. Em caso de perda de dados ou duplicação, pare e preserve as cópias. Não envie extratos reais, credenciais ou backups pessoais.

Este roteiro cobre parte do [Gate B](RELEASE_CRITERIA.md#gate-b). Ainda é preciso conferir os demais cenários, incluindo atualização de versões antigas, cópia com fila sem lançamentos, regras futuras, edição protegida e indicadores do painel.
