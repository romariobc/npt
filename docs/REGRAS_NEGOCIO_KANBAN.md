# Regras do fluxo operacional e do Kanban NPT

Consolidação: 15/12/2026.

Este documento reúne os requisitos definidos pelo responsável pelo projeto na
conversa de levantamento. É a referência para o próximo redesenho do NPT. A
descrição do processo não comprova implantação institucional, homologação,
autenticação real ou implementação das regras no código atual.

## 1. Finalidade e limites

O módulo acompanha o trabalho da farmácia sobre prescrições de nutrição
parenteral emitidas no AGHU e recebidas por e-mail: avaliação e encaminhamento
à empresa, chegada e conferência das bolsas, armazenamento, dispensação e
ocorrências. Também deve apoiar a conferência mensal de quantidades e lotes.

A elaboração da prescrição permanece no AGHU. O módulo não calcula formulações,
recomenda tratamentos nem confirma a administração ao paciente. Receber o e-mail
e encaminhá-lo à empresa são atividades do processo; sua automação e integrações
com AGHU e e-mail não foram definidas nesta entrega.

A demonstração pública usa exclusivamente dados fictícios. Papéis apresentados
em uma demonstração não constituem autenticação ou autorização de produção.

## 2. Unidade de acompanhamento e identificadores

| Regra | Definição |
|---|---|
| RN-01 | O card é criado quando a farmácia recebe o e-mail da prescrição e lança suas informações. |
| RN-02 | No fluxo inicial, uma prescrição é para um paciente e corresponde a uma bolsa. Um paciente pode possuir outras prescrições, com seus próprios registros. |
| RN-03 | O código da bolsa corresponde ao lote e identifica exclusivamente aquela bolsa; não se repete. |
| RN-04 | Toda bolsa que chega deve ter sua chegada registrada, inclusive se reprovada na vistoria. O recebimento deve estar vinculado a uma prescrição de paciente. |
| RN-05 | A mesma chegada não pode ser contabilizada novamente pela repetição de seu lote. |

O card precisa de um identificador interno estável desde a criação, antes de o
lote estar disponível. O lote é associado à prescrição quando conhecido. Os IDs
internos, o lote e a numeração de apresentação não devem ser confundidos.

A substituição de uma bolsa por outra de lote diferente para a mesma prescrição
foi adiada como possível melhoria: [issue #1](https://github.com/romariobc/npt/issues/1).
Não implementar automaticamente essa exceção no primeiro Kanban.

## 3. Responsabilidades definidas

| Ação | Responsável ou participantes |
|---|---|
| Receber o e-mail, avaliar a prescrição e encaminhar à empresa | Farmacêutico. |
| Receber a bolsa, conferir e sinalizar problemas | Farmacêutico, técnico ou auxiliar. |
| Dispensar as bolsas no plantão noturno | Farmacêutico, técnico ou auxiliar. |
| Registrar a confirmação do fornecedor para dedução | Exclusivamente farmacêutico. |
| Conferir as fichas, prescrições e lotes e preparar a apuração mensal | Funcionário administrativo. |
| Conferir o relatório antes do encaminhamento ao financeiro | Gerência da farmácia. |

Técnicos e auxiliares podem sinalizar problemas; essa sinalização não equivale à
confirmação do fornecedor. A identificação da pessoa que executou uma ação deve
ser preservada, além da função utilizada.

O processo administrativo acima está definido como atividade de negócio. O nível
de acesso do administrativo e da gerência ao software ainda precisa ser definido.

## 4. Fluxo principal e colunas

| Coluna | Situações representadas | Confirmação para avançar |
|---|---|---|
| 1. Avaliação da prescrição | E-mail recebido, dados registrados e avaliação/encaminhamento pendentes. | Farmacêutico confirma avaliação e encaminhamento à empresa. |
| 2. Recebimento da bolsa | Aguardando entrega; chegada e vistoria; eventual não conformidade. | Recebimento conforme e armazenamento registrados. |
| 3. Dispensação | Bolsa aceita, armazenada na geladeira e aguardando retirada. | Reconferência e entrega ao responsável pela retirada registradas. |

### Avaliação e encaminhamento

Uma prescrição errada ou não encaminhada deve permanecer acompanhável como
pendência/ocorrência, sem gerar contagem de bolsa recebida quando nenhuma bolsa
chegou. Encaminhar à empresa permite informar "Aguardando entrega"; não comprova
que a empresa iniciou a produção.

### Chegada, vistoria e armazenamento

A chegada física e a aprovação na vistoria são acontecimentos distintos. A
reprovação não apaga a chegada nem a retira da contagem bruta. Quando a bolsa
chegar acompanhada de prescrição atualizada após mudança de unidade ou leito, a
equipe atualiza esses campos no registro de chegada. O card e o lote permanecem
os mesmos; o histórico registra os valores anteriores, os novos e o profissional
simulado que registrou a mudança. Sem mudança, os valores permanecem iguais.

A conferência considera identificação da bolsa e do paciente, correspondência
com a prescrição, informações nutricionais e condições físicas, como vazamentos
e danos. Os formulários fotografados também possuem controles de temperatura,
volume, vazão, data de manipulação, lote e responsável. A representação exata
desses campos na interface será detalhada, sem inventar parâmetros clínicos.

Uma bolsa reprovada não avança para dispensação. Seu problema e seu desfecho
devem permanecer visíveis e ligados à chegada registrada.

### Dispensação

A rotina informada de retirada ocorre por volta das 21h. O horário previsto não
substitui a reconferência nem executa uma movimentação automática.

Na retirada, é conferida a correspondência do código/lote com a identificação.
Devem ficar registrados o lote, o horário efetivo e quem entregou e recebeu.
Após a confirmação, o fluxo operacional principal fica dispensado e permanece
consultável no histórico. Dispensada não significa administrada ao paciente.

Bolsa não retirada permanece como pendência e precisa de esclarecimento sobre
seu destino. A ausência de retirada não determina automaticamente perda,
inutilização ou dedução.

## 5. Ocorrências e deduções

| Situação | Tratamento | Efeito na contagem mensal |
|---|---|---|
| Prescrição errada ou não enviada, sem chegada de bolsa | Documentar o problema e sua resolução. | Não gera entrada de bolsa. |
| Bolsa conforme recebida | Registrar chegada e vistoria. | Conta como chegada. |
| Bolsa reprovada na vistoria | Registrar chegada, motivo e bloqueio da dispensação. | Conta como chegada; dedução ainda não está confirmada. |
| Atraso ou problema posteriormente resolvido sem devolução | Documentar o problema. | Não gera dedução por si só. |
| Bolsa inutilizada por perda de acesso ou acontecimento na enfermaria/hospital | Registrar o acontecimento e o destino. | Mantém a entrada; não gera dedução por esse motivo. |
| Devolução por problema do produto | Registrar motivo, lote e acompanhamento com o fornecedor. | Dedução depende da confirmação do fornecedor registrada pelo farmacêutico. |
| Inutilização por defeito da empresa, sem retorno físico da bolsa | Preservar chegada, motivo, lote, inutilização e confirmação do fornecedor. | Pode gerar dedução após essa confirmação. |

### RN-06 — Condição para dedução

Sinalizar uma não conformidade, registrar uma devolução ou registrar uma
inutilização não confirma automaticamente a dedução. Apenas o farmacêutico pode
registrar a confirmação do fornecedor que a fundamenta. Enquanto essa confirmação
não existir, a tratativa deve aparecer como pendente, separada das deduções
confirmadas.

### RN-07 — Preservação e unicidade

Uma devolução ou inutilização acrescenta acontecimentos ao histórico; não exclui
o recebimento original. O mesmo lote não pode produzir deduções duplicadas por
possuir vários registros relacionados ao mesmo problema.

### Organização das informações na implementação

Separar conceitualmente: condição identificada, origem do problema, destino físico
da bolsa e situação da confirmação com o fornecedor. As opções existentes
"Orientação da enfermagem", "Orientação médica", "Outro" e "Perda" precisam ser
acomodadas nessa organização sem perder seu conteúdo histórico. Não tratar
"orientação" como prova automática de devolução física ou de dedução.

## 6. Conferência mensal

### RN-08 — Base de contagem

A apuração parte de todas as bolsas que chegaram à farmácia, inclusive as
reprovadas, identificadas por seus lotes exclusivos e prescrições vinculadas.
Não parte apenas das dispensações. Prescrições sem chegada não aumentam essa
contagem.

### RN-09 — Competência

A dedução pertence ao mês da chegada da bolsa. Exemplo confirmado: uma bolsa
recebida em 31 de janeiro e devolvida/inutilizada em 1º de fevereiro, com dedução
confirmada, deve ter essa dedução atribuída a janeiro.

É necessário preservar separadamente a data de chegada, a data da ocorrência e
a data de confirmação. Atribuir a dedução a janeiro não significa alterar essas
datas para simular que todos os acontecimentos ocorreram em janeiro.

### RN-10 — Conteúdo e encaminhamento

O relatório contém quantidades e lotes, permitindo conferir sua relação com as
prescrições e os acontecimentos que justificam deduções. Não calcula valores
monetários. O administrativo prepara a conferência, a gerência da farmácia
verifica e encaminha ao financeiro.

A especificação da tela deve distinguir chegadas, destinos, tratativas pendentes
e deduções confirmadas. Destino físico e condição de dedução são dimensões
diferentes; não somar todas essas categorias como se fossem grupos exclusivos
de bolsas.

### RN-11 — Histórico e conservação

Exportar um relatório não elimina registros nem reinicia IDs. As 48 horas
discutidas anteriormente não são um prazo de eliminação definido: os registros
precisam sustentar a conferência mensal e o esclarecimento das pendências. A
política final de conservação ainda não foi estabelecida.

## 7. Requisitos derivados para o próximo incremento

Estas são consequências técnicas das regras acima, ainda não funcionalidades
comprovadas no sistema:

- Um card acompanha o fluxo de uma prescrição/bolsa e apresenta apenas a ação
  disponível naquela etapa.
- O card avança após confirmação e gravação bem-sucedida; não apenas por arraste,
  horário ou mudança visual.
- O registro de chegada é preservado independentemente do resultado da vistoria.
- Uma não conformidade impede a dispensação e tem acompanhamento próprio.
- O histórico registra a sequência dos acontecimentos e os respectivos autores.
- A confirmação do fornecedor exige o papel de farmacêutico. Em uso real, essa
  restrição precisa ser aplicada pelo serviço responsável pelos dados, além da UI.
- Perdas/devoluções e histórico têm áreas próprias e acesso contextual pelo card.
- O quadro diário não deve ocultar pendências com o fornecedor só porque a bolsa
  saiu do fluxo principal.
- Registros antigos mantêm IDs e conteúdo; o redesenho não autoriza limpeza ou
  migração destrutiva dos dados existentes.

## 8. Cenários de aceitação para a implementação

1. Criar card ao lançar a prescrição recebida por e-mail; ainda sem lote.
2. Farmacêutico confirmar avaliação/encaminhamento; card aguarda entrega.
3. Registrar chegada conforme com lote exclusivo; contar a chegada e avançar
   somente após conferir e confirmar o armazenamento.
4. Registrar chegada reprovada; contar a chegada, preservar o motivo e impedir a
   dispensação.
5. Impedir nova entrada com o mesmo lote já registrado.
6. Registrar dispensação por profissional habilitado no fluxo e manter histórico.
7. Registrar ocorrência de atraso resolvida; não criar dedução automática.
8. Registrar inutilização por acontecimento do hospital; manter a contagem da
   chegada sem dedução por esse motivo.
9. Sinalizar defeito da empresa como técnico/auxiliar; manter confirmação pendente.
10. Impedir que técnico/auxiliar confirme o fornecedor para dedução.
11. Farmacêutico registrar confirmação para devolução ou inutilização por defeito
    da empresa; reconhecer uma única dedução para o lote.
12. Atribuir dedução confirmada depois da virada do mês ao mês de chegada, mantendo
    as datas reais e o recebimento original.
13. Gerar relatório de quantidades/lotes sem apagar histórico ou reutilizar IDs.

Esses cenários são critérios a verificar no desenvolvimento; não são resultados
de testes já executados.

## 9. Pontos remanescentes

Não impedem a organização visual das três etapas, mas precisam de definição
antes de concluir a apuração e o uso operacional:

- Evidência/referência exigida para registrar a confirmação do fornecedor.
- Como corrigir ou revisar um relatório de mês já conferido após uma confirmação
  tardia; o mês de competência já está definido pela RN-09.
- Campos obrigatórios de cada conferência e representação da identificação das
  pessoas que entregam e retiram.
- Tratamento de uma bolsa fisicamente apresentada cuja prescrição não possa ser
  localizada no momento; não inventar um vínculo para concluir o recebimento.
- Política de conservação, acesso administrativo e tratamento de correções.
- Substituição por outro lote: manter no backlog, conforme issue #1.

## 10. Relação com a documentação e implementação anteriores

Para as regras de processo do novo Kanban, esta consolidação substitui propostas
antigas incompatíveis, especialmente o mapeamento "Bolsa Recebida → Em Preparo"
e a inclusão de "Administradas" no fluxo principal da farmácia presentes em
`SESSION-SUMMARY-2025-01.md`.

O código atual ainda não materializa todas essas regras. Em particular, a versão
local associa recebimento inconsistente a "Devolvida", e a versão SharePoint
atualiza a prescrição para "Bolsa Recebida" independentemente do resultado da
vistoria. Essas divergências precisam ser corrigidas na implementação do fluxo.

Documentos e fotos antigos são evidências para análise, não comprovação de
homologação ou de controles de produção. Fotografias com dados identificáveis
não devem ser usadas como exemplos da demonstração pública.
