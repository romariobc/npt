# NPT · Acompanhamento de bolsas terceirizadas

**Demonstração:** [abrir o Kanban](https://npt-demo.vercel.app/) · **PR em andamento:** [#4](https://github.com/romariobc/npt/pull/4)

Farmácias que contratam a produção de nutrição parenteral total (NPT) precisam coordenar prescrições, bolsas fabricadas por uma empresa externa, recebimentos, armazenamento e dispensações. Este projeto explora uma forma mais clara de acompanhar esse percurso e de preparar a conferência mensal dos lotes e das quantidades.

> Esta é uma demonstração de portfólio com dados fictícios e perfis simulados. Não é um sistema aprovado para uso assistencial ou administrativo real.

## O problema que o projeto aborda

O processo envolve várias pessoas e acontece em momentos diferentes. A médica prescreve no sistema hospitalar e envia a prescrição à farmácia; a equipe avalia e encaminha o pedido à empresa terceirizada; a bolsa chega depois e precisa ser conferida contra a prescrição; as bolsas aceitas são armazenadas e retiradas para distribuição às unidades. No fim do mês, a farmácia precisa reconciliar os lotes recebidos e as deduções autorizadas antes de encaminhar os quantitativos para conferência gerencial e faturamento.

Quando esse acompanhamento depende de e-mails, papéis e registros separados, fica mais difícil responder perguntas simples: a bolsa chegou? Foi aprovada? Onde está no fluxo? Quem registrou a conferência? Houve uma ocorrência? A bolsa continua contabilizada ou existe uma dedução confirmada pelo fornecedor? Um lote sem retirada ou uma ocorrência hospitalar não deve desaparecer da apuração.

## Como o Kanban ajuda

O quadro organiza cada prescrição e sua bolsa em três etapas visíveis:

1. **Prescrição:** registra a chegada do e-mail e permite ao farmacêutico confirmar a avaliação e o encaminhamento à empresa.
2. **Recebimento da bolsa:** registra o lote, o resultado da vistoria e o armazenamento. A chegada permanece contabilizada mesmo quando a bolsa é reprovada; nesse caso, a dispensação fica bloqueada.
3. **Dispensação:** permite reconferir lote e identificação, registrar quem entregou e recebeu e concluir o fluxo.

As ações ficam no próprio card. Ocorrências, histórico e conferência mensal estão disponíveis em áreas de apoio. Se a bolsa chegar com uma prescrição atualizada após mudança do paciente de unidade ou leito, a equipe pode atualizar esses dados no recebimento. O card e o lote permanecem vinculados, e a alteração é acrescentada ao histórico.

O perfil simulado de Enfermagem vê o Kanban em modo somente leitura e pode sinalizar devolução ou perda na área **Perdas e devoluções**, selecionando uma bolsa e descrevendo o motivo, por exemplo, paciente sem acesso ou bolsa suspensa. Esse perfil não vê detalhes dos cards, ocorrências existentes, Histórico ou Conferência mensal. Farmacêutico tem acesso a todas as áreas; Técnico e Auxiliar podem operar o fluxo e sinalizar problemas, mas não veem Histórico nem Conferência mensal. A ocorrência de Enfermagem fica ligada ao lote, mantém a chegada contabilizada e não gera dedução para o fornecedor.

## Ocorrências e conferência mensal

O sistema distingue problemas ligados à empresa de acontecimentos hospitalares. Uma bolsa inutilizada na enfermaria por perda de acesso continua contabilizada e não cria dedução para o fornecedor. Uma bolsa reprovada por defeito da empresa também é contabilizada na chegada; a dedução só entra depois da confirmação do fornecedor registrada pelo farmacêutico. Técnicos e auxiliares podem sinalizar e documentar problemas.

A conferência mensal é organizada pelo mês em que a bolsa chegou. Portanto, quando o fornecedor confirma em dezembro uma dedução relativa a uma bolsa recebida em novembro, a dedução permanece na competência de novembro. O CSV administrativo inclui totais de bolsas, deduções confirmadas, quantidade após deduções e bolsas com dedução pendente, além de uma linha por lote. Ele não exporta nomes, prontuários, leitos ou dados clínicos.

O perfil farmacêutico também pode gerar um PDF operacional de rastreabilidade para a competência selecionada. Esse documento contém as iniciais do paciente, número do prontuário, código/lote da bolsa, nomes informados de quem entregou e recebeu e as movimentações registradas com data e hora. O PDF é aberto na função de impressão do navegador, onde pode ser salvo como PDF. Os textos livres de ocorrências são omitidos; o evento e sua autoria simulada permanecem na cronologia. A geração acontece no navegador, usando os registros locais.

Iniciais combinadas com prontuário e código da bolsa não tornam o documento anônimo. Trate o PDF como dado pessoal, limite o acesso e use somente dados fictícios nesta demonstração. A interface não oferece armazenamento institucional, controle de acesso real nem transmissão segura para esse arquivo.

## Experimentar a demonstração

Abra o [Kanban publicado](https://npt-demo.vercel.app/). Os dados ficam no armazenamento local do navegador em que foram criados; não são compartilhados com outros usuários nem sincronizados entre dispositivos. O seletor de perfil apenas simula permissões para explorar os fluxos.

Para executar localmente, use Node.js na raiz do repositório:

```powershell
node apps/web/build-demo.mjs
python -m http.server 8080 --directory dist
```

Depois, acesse http://localhost:8080. A interface anterior permanece em `/legacy/` na demonstração publicada.

## Estado e limites

O Kanban, os registros de ocorrência, o histórico e os relatórios funcionam como uma prévia individual no navegador. A demonstração não autentica usuários, não oferece armazenamento institucional ou backup, não integra com AGHU, e-mail, SharePoint, Entra ID ou o fornecedor e não comprova acesso seguro, retenção de dados ou operação clínica. As confirmações e autorias exibidas são simuladas.

O objetivo do piloto é tornar o fluxo e as regras discutíveis e verificáveis com a equipe, antes de qualquer avaliação de incorporação pela TI. Uma eventual adoção institucional exige arquitetura, identidade, armazenamento, permissões, auditoria, privacidade, continuidade e validação do processo definidos com o hospital.

## Desenvolvimento

O projeto usa HTML, CSS e JavaScript sem framework de aplicação. O Kanban está em `apps/web/design/`; as transições e regras demonstrativas estão em `model.mjs`, e a exportação mensal em `report.mjs`. O build publica o Kanban em `dist/index.html` e mantém a interface anterior em `dist/legacy/`.

Para executar os testes das regras e da exportação:

```powershell
node --test apps/web/design/model.test.mjs apps/web/design/report.test.mjs
```

As [regras consolidadas do fluxo](docs/REGRAS_NEGOCIO_KANBAN.md) descrevem as decisões de negócio que orientam esta demonstração.

## Licença

Distribuído sob a licença MIT. Consulte [LICENSE](LICENSE).
