# Evolução GBTLI: plano de implementação

> Executar inline (superpowers:executing-plans). Sem commit e sem push: o usuário pediu para não publicar.

**Goal:** página que organiza evolução colada no modelo GBTLI e mostra os alertas da indução.
**Architecture:** `protocolo.js` (datas e alertas) e `organizador.js` (texto -> seções) são funções puras,
usadas por `index.html` e pelos testes em Node. As seções são strings editáveis; os alertas são relidos delas.
**Tech Stack:** HTML/CSS/JS puro, `node --test`.
**Spec:** docs/superpowers/specs/2026-12-27-evolucao-gbtli-design.md

## Global Constraints
- Sem IA, rede, dependências ou armazenamento no navegador.
- Campo vazio: título + rótulo + valor em branco. Nunca "nega", nunca "não realizado".
- Prazos e critérios só do documento "Modelo Completo GBTLI".
- Exemplos dos testes são fictícios.

## Review Focus
- `µg` em caixa alta viraria "MG" (erro de 1000x): sai "MCG".
- Leucócitos "0,9" ou neutrófilos em %: valor ambíguo é dado que falta, não critério ausente.
- "Leuco 2300 > 900": vale o último da sequência.
- "MEROPENEM D1 (10/03)" não pode ser lido como D1 do protocolo.
- Colar de novo a saída da ferramenta devolve o mesmo texto, com datas ajustadas preservadas.

### Task 1: `evolucao-gbtli/protocolo.js` + `testes/protocolo.test.js`
Produz: `lerData(txt, refISO)->ISO|null`, `somar(iso,n)`, `dif(a,b)`, `br(iso)`, `calendario(d1, ajustes)->{5:ISO,...}`,
`postergarD12(crit)->{motivos,faltam}`, `lerDRM(txt)->{valor,alta}|null`, `alertas(ctx)->[{nivel,titulo,itens}]`,
níveis `critico|atrasado|hoje|proximo` nesta ordem.
- [ ] Testes: calendário, limites do D12 (1000/300/2/1,4), dado faltante, risco no D26/D49, PEG, ordem; falham; implementar; passam.

### Task 2: `evolucao-gbtli/organizador.js` + `testes/organizador.test.js`
Consome: datas da Task 1. Produz: `organizar(texto, hojeISO)->{secoes,naoClassificado,info}`,
`montarTexto(secoes, dataISO)`, `lerDados(secoes, hojeISO)`, `atualizarProtocolo(secoes, datas, hojeISO)`, `pendencias(id, texto)`.
- [ ] Testes: títulos bagunçados, nada se perde, vazios em branco, ida e volta, itens do Review Focus; falham; implementar; passam.

### Task 3: `evolucao-gbtli/index.html`, card no painel, README
- [ ] Colar -> Organizar -> Copiar; alertas ao lado; mover não classificado; aviso de data diferente.
- [ ] Conferir no navegador, em tela larga e no celular, com texto fictício.
