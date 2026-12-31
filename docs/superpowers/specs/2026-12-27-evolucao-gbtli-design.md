# Evolução GBTLI: organizador e alertas do protocolo

Data: 27/12/2026. Situação: aprovado em 27/12/2026.

## Intenção
O médico cola uma evolução desorganizada, já com os dados do dia, de paciente em protocolo GBTLI 2021 e
recebe o texto no modelo padrão, pronto para copiar, com os alertas do dia do protocolo ao lado. Objetivos: não reescrever a evolução à mão,
não perder exame ou parecer na data certa e deixar evidente o que falta preencher.

Fonte única do modelo, dos prazos e dos critérios: "Modelo Completo GBTLI.docx".

## Dentro e fora do escopo
- Dentro: evolução da manhã, fase de indução (D0 a D49), página nova no painel.
- Fora: outras fases, outros protocolos, tarde/noite, integração com o iDoctor, mudanças na Admissão
  e no card "Evolução na UTI".
- Não pode acontecer: IA ou envio de dados pela rede; texto colado sumir; a ferramenta escrever "nega" ou inventar resultado.

## Abordagens
- A. Texto único: mais rápido, mas esconde erro de classificação.
- B. Seções editáveis: mostra o que foi para onde e o que falta. **Escolhida.**
- C. Ampliar a Admissão: descartada; é formulário do zero e há risco de quebrar o que funciona.

## Uso
1. Colar o texto, já com os dados do dia, e clicar em Organizar.
2. A evolução sai pronta no modelo, com os alertas ao lado. D1, data, risco e exames são lidos do texto.
3. Copiar. Corrigir seções ou encaixar o "Não classificado" só quando precisar.

Se o D1 não estiver no texto, a página pede só essa data; sem ela, organiza a evolução mas não calcula alertas.
Sem data da evolução no texto, usa a data do computador.

## Reconhecimento, sem IA
- Títulos e sinônimos, com ou sem #, acento, dois-pontos ou caixa alta (ex.: HD, HDA, MUC, ATB, DVA, EF, CD).
- Padrões dentro do texto: datas, DIH, leito, peso, SC, sinais vitais, culturas (HMC, URC), sorologias,
  blocos D5 a D49.
- Trecho sem destino claro vai para "Não classificado". Todo trecho colado aparece em algum lugar.
- Saída em caixa alta. Fora isso, o conteúdo não é reescrito.

## Campo vazio (regra do Felipe)
Seção ou linha sem dado nunca é omitida: sai com o título e os rótulos do que deveria conter, e o valor em
branco, inclusive no texto copiado. Sem "[PREENCHER]", sublinhado ou outro marcador.

    # DISPOSITIVOS
    - TIPO:      LOCAL:      DATA DE INSERÇÃO:
    # HPP
    - ALERGIAS:
    # CONTROLES
    TAX:      // FC:      // FR:      // PAM:      ...

Vale também para alergias, comorbidades, câncer na família, corticoide prévio, pareceres e ventilação
mecânica. Esta regra substitui a omissão prevista na Parte 3 do documento. Só na tela, as seções pendentes
ficam destacadas e um contador mostra quantos campos faltam. Copiar continua permitido.
Etapa do protocolo que ainda não chegou sai com a data calculada e os campos em branco, sem contar como
pendência.

## Dados do dia
- Tudo o que foi colado entra na seção correspondente, inclusive controles, ventilação, exame físico e
  condutas. Não há selo de revisão nem campo apagado.
- Única proteção: se a data da evolução no texto não for a de hoje, um aviso de uma linha mostra a data
  encontrada. Não bloqueia a cópia.

## Alertas
Ficam fora do texto do prontuário, nesta ordem: critério que muda conduta; etapa atrasada ou sem registro;
fazer hoje; próximos 2 dias. Incluem exames, avaliações e pareceres da Parte 2, com a condição de cada um.
- D(n) = D1 + (n - 1) dias. Cada data pode ser ajustada à mão se a quimioterapia for adiada; a página lembra
  de confirmar com a hematologia e não recalcula as etapas seguintes sozinha.
- Sem resultado é "sem registro", nunca "não realizado".
- D12: leucócitos, neutrófilos, BRT, BRD, mucosite e infecção grave são lidos do texto, e o alerta mostra o
  valor e a data usados; dá para corrigir na tela. Se um critério for atendido, alerta para postergar a daunorrubicina. Se faltar dado, diz qual e não conclui que está ausente.
- DRM do D19 >= 0,1%: alerta de PEG no D42.
- Exames condicionados a risco, SNC, PLT, leucócitos ou genética mostram a condição quando faltar o dado.
- D49 em baixo risco: só exames gerais, sem LCR, mielograma e DRM (confirmado em 31/12/2026).
- Depois do D49: avisa que a ferramenta cobre só a indução.
- PROGRAMAÇÃO recebe a próxima etapa com data. Alerta nunca vira CONDUTA sozinho.

## Decisões minhas, para conferir
- Nada é salvo no navegador, porque o computador é compartilhado. Fechar a página perde o texto, com aviso.
- Pasta `evolucao-gbtli/`, separando página, organizador e regras do protocolo, para que mudar um prazo
  não mexa no resto. Sem dependências externas.
- Testes automáticos do organizador (nada se perde), das datas, dos limites do D12 e dos campos vazios.
- Card "Modelo de evolução GBTLI" junto das ferramentas da UTI.

## Pendente
- Uma ou duas evoluções reais, sem identificação, para ajustar os sinônimos. Não entram no repositório,
  que é público; os testes usam exemplos fictícios.
- D49 em baixo risco: resolvido em 31/12/2026 (só exames gerais).
