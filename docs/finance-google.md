# Acesso da Central ao financeiro

## Ativar leitura privada

Use a conta Google que administra a Zumba do Cris. O comando abaixo cria um projeto exclusivo, sem ativar faturamento. A identidade aceita somente a versão de produção da Central e não recebe papéis de administração no Google Cloud. O acesso de leitura à planilha precisa ser concedido separadamente.

No terminal do Cloud Shell, execute

```bash
bash tools/finance-google.sh
```

Confira a conta e digite SIM. Se aparecer uma autorização do Google, confira a solicitação. Se a configuração parar pela propagação das permissões, aguarde um minuto e repita o comando na mesma conta.

## Finalizar

Copie apenas FINANCE_PROJECT_ID e FINANCE_PROJECT_NUMBER no chat. Não envie senhas ou tokens. O assistente deverá vincular a conta leitora à planilha, validar em modo de prévia e somente então habilitar o processamento.

## Operação

A configuração exige FINANCE_SHEET_ID, FINANCE_PROJECT_ID, FINANCE_PROJECT_NUMBER e FINANCE_SYNC_MODE na produção. Em preview, a rota GET /api/finance/sync com a sessão de professor calcula totais sem alterar a base. Em live, a consulta de Alunos aplica a decisão e a tarefa diária autenticada por CRON_SECRET atualiza somente o status do cadastro na Central. Itens não processados dentro do limite de tempo ficam para outra execução. Para parar, desative FINANCE_SYNC_MODE e publique de novo. O status gravado anteriormente não será revertido.
