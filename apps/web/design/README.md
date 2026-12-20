# Primeira proposta de design NPT

Prévia navegável com dados fictícios para avaliar a apresentação do Kanban e as
regras consolidadas em `docs/REGRAS_NEGOCIO_KANBAN.md`.

Prévia publicada: https://npt-demo.vercel.app/design/

## Executar

Na raiz do repositório:

```powershell
node apps/web/build-demo.mjs
python -m http.server 8080 --directory dist
```

Abra http://localhost:8080/design/. A página anterior continua em `/`.

O build copia somente os arquivos de execução da proposta para `dist/design/`.
Os testes e este README não integram o diretório de publicação.

## Explorar

- Entre com um e-mail fictício e escolha o papel para abrir somente as funções
  disponíveis para esse perfil nesta demonstração. Saia antes de trocar de papel.
- Abra um card para conferir e confirmar a etapa correspondente.
- Cadastre uma prescrição fictícia para iniciar o fluxo.
- No recebimento, uma reprovação registra a chegada e bloqueia a dispensação.
- Ao avançar uma bolsa, a etapa anterior fica concluída e somente para leitura.
- Quando todas as bolsas do ciclo terminam, o Kanban fica vazio e libera novas
  prescrições no próximo dia. Os registros anteriores permanecem no histórico e
  na apuração mensal.
- Detalhe a ocorrência e seu destino em Ocorrências.
- Saia e entre com outro papel para comparar os escopos de Enfermagem,
  Farmacêutico, Técnico e Auxiliar.
- Apenas o perfil simulado de farmacêutico registra a confirmação do fornecedor.
- Consulte dezembro e novembro de 2026 na conferência mensal. O exemplo de
  novembro possui confirmação em dezembro, conservando a competência da chegada.
- Restaure os exemplos pelo rodapé quando desejar.

## Direção visual

Tipografia DM Sans com fallback de sistema, Kanban de três colunas ocupando a
área principal e uma cor própria para cada etapa: azul para prescrição, âmbar
para recebimento e verde para dispensação. As etapas anteriores são marcadas
como concluídas e somente para leitura. Não há barra lateral de comandos. As
conferências abrem em uma janela central sobre o quadro. Cor é acompanhada de
texto em estados de pendência. Em telas pequenas, os acessos se reorganizam e
as três colunas permanecem lado a lado, com rolagem horizontal dentro do quadro.
Os cards são empilhados somente dentro da respectiva etapa. O quadro pode
receber foco para rolagem pelo teclado. A conferência usa diálogo nativo, com Escape,
contenção de foco e rótulos para campos e ações.

## Limites

Este é um protótipo local, não uma aplicação operacional de saúde. O formulário
de entrada grava o e-mail digitado e o papel escolhido no navegador. Não há
senha, verificação do e-mail, controle de acesso de servidor ou integração com
Entra ID, SharePoint, AGHU, e-mail ou fornecedor. A autoria registra o e-mail
informado e não prova a identidade de quem realizou a ação.
O formulário simplifica a vistoria: não estabelece critérios clínicos, validação
de formulações ou parâmetros de temperatura. A referência da confirmação do
fornecedor é ilustrativa; não valida documentos externos.

Os exemplos e interações ficam em `localStorage` na chave
`npt_design_preview_v1`, separada da demonstração anterior. Restaurar exemplos
substitui apenas essa chave. A sessão fica em `npt_demo_session_v1` e é removida
ao sair. A persistência do navegador não assegura backup, retenção institucional
ou disponibilidade entre dispositivos.

## Validar regras simuladas

```powershell
node --test apps/web/design/model.test.mjs apps/web/design/report.test.mjs
```

Os testes cobrem transições, lotes duplicados, chegada reprovada contabilizada,
restrições dos papéis simulados, dedução condicionada à confirmação, competência
da chegada e preservação da contagem após ocorrências e dispensação.

## Exportação mensal

O CSV UTF-8 com BOM usa ponto e vírgula e oito colunas fixas. As linhas
`Resumo` apresentam total de bolsas recebidas, deduções confirmadas, quantidade
final após deduções confirmadas e bolsas com dedução pendente. Somente as
linhas `Bolsa` representam entradas individuais, com quantidade 1; não some
linhas de resumo com as linhas de bolsas.

Cada bolsa informa lote, chegada, situação e dedução (`Confirmada`, `Pendente`
ou `Sem dedução`). Pendências não reduzem a quantidade final. A competência
continua sendo a da chegada, mesmo com confirmação posterior. A exportação
não inclui paciente, prontuário, leito, identificador da prescrição, dados
clínicos, autoria ou textos livres de ocorrências. O lote permanece como
referência de conferência; isso não constitui garantia de anonimização.

Os dois testes de exportação verificam resumo, competência, estados da dedução,
exclusão de dados dos pacientes e escape de campos CSV e fórmulas de planilha.

## Verificação em 15/12/2026

Oito testes de regras passaram. A verificação funcional em Edge com Playwright
confirmou três colunas lado a lado no desktop, ausência de barra lateral, janela
central de conferência, avanço após confirmação, reprovação bloqueando a
dispensação, confirmação pelo farmacêutico simulado, competência mensal,
exportação CSV, histórico, persistência, filtros e restauração dos exemplos.
Não houve erros JavaScript não tratados no fluxo testado nem overflow horizontal
nas larguras de 1024, 760, 390 e 320 pixels. Não é uma auditoria completa de
acessibilidade nem validação para uso institucional.

A orientação horizontal foi verificada em 1440, 1024, 760, 600, 390 e 320 pixels:
as três etapas ficam na mesma linha em todas as larguras. Em telas estreitas,
a rolagem ocorre dentro do quadro, sem alargar a página.
