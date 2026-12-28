const test=require('node:test'),A=require('node:assert/strict');
const O=require('../organizador.js'),P=require('../protocolo.js');
const HOJE='2026-03-21';
// Exemplo fictício
const BAGUNCA=`Evolução médica 21/03/26
DIH 12 LEITO 5  PESO: 18 kg SC 0,74
HD: LLA B alto risco; neutropenia febril
protocolo GBTLI 2021, inicio da indução em 10/03/26
HDA: Criança com febre há 3 semanas, palidez.
Transferida do interior.
Alergias: nega
MUC:
- prednisona 60mg/m2/dia (10/03 - )
- fentanil 1 µg/kg/h
Dispositivos: CVC em jugular direita (09/03)
Culturas
HMC 1 e 2 (18/03): negativas até o momento
LAB
20/03: Hb 8,1 Leuco 2300 > 900 Neut 280 plaq 23.000 BT 2,5 BD 1,6
exames
Rx de tórax (09/03): sem alargamento
D5 (14/03): LCR negativo, ECG pré normal, troponina 4h 0,01
D19 previsto
Exame físico: BEG, hipocorado
AC: RCR 2T BNF  AP: MV+ sem RA
ABD: flácido, sem mucosite
sinais vitais: Tax 36,5 FC 110 FR 24 PAM 65 Sat 98% BH +120
CD:
- manter cefepime
- MEROPENEM D1 (10/02) suspenso
algo solto sem titulo?
Programação: transfundir se Hb < 7`;
const r=O.organizar(BAGUNCA,HOJE), T=O.montarTexto(r.secoes,r.info.data);
test('distribui nas seções',()=>{
  const s=r.secoes;
  A.match(s.cab,/DIH: 12/);A.match(s.cab,/LEITO: 5/);A.match(s.cab,/PESO: 18 KG/);A.match(s.cab,/SC: 0,74/);
  A.match(s.base,/LLA B/);A.match(s.atuais,/NEUTROPENIA/);A.match(s.risco,/ALTO RISCO/);
  A.match(s.hda,/TRANSFERIDA/);A.match(s.hpp,/ALERGIAS: NEGA/);A.match(s.emuso,/PREDNISONA/);
  A.match(s.dispositivos,/CVC/);A.match(s.culturas,/HMC 1 E 2 \(18\/03\)/);A.match(s.lab,/HB 8,1/);
  A.match(s.imagem,/RX DE TÓRAX/);A.match(s.acomp,/D5 \(14\/03\/2026\):\n- LCR: NEGATIVO/);
  A.match(s.evolucao,/AO EXAME: BEG/);A.match(s.evolucao,/AUSCULTA CARDÍACA: RCR/);A.match(s.evolucao,/AUSCULTA PULMONAR: MV/);
  A.match(s.controles,/TAX: 36,5 .*FC: 110 .*FR: 24 .*PAM: 65 .*SAT: 98% .*BH: \+120/);
  A.match(s.condutas,/CEFEPIME/);A.match(s.programacao,/TRANSFUNDIR/);
});
test('D1, data e risco saem do texto',()=>{
  A.equal(r.info.d1,'2026-03-10');A.equal(r.info.data,HOJE);A.equal(r.info.risco,'alto');A.equal(r.info.citaGBTLI,true);
});
test('µg vira MCG',()=>{A.match(r.secoes.emuso,/1 MCG\/KG/);A.doesNotMatch(T,/ΜG| MG\/KG\/H/)});
test('nada se perde',()=>{
  const n=s=>O.norm(s.replace(/[µμ]g/g,'mcg'));
  const fim=n(T+' '+r.naoClassificado.join(' ')).match(/[A-Z0-9,]{3,}/g);
  const titulos=new Set(['MUC','LAB','EXAMES','SINAIS','VITAIS','EVOLUCAO','MEDICA','ABD','EXAME','FISICO']);
  const faltou=n(BAGUNCA).match(/[A-Z0-9,]{3,}/g).map(w=>w.replace(/,+$/,'')).filter(w=>w.length>2&&!titulos.has(w)&&!fim.some(f=>f.replace(/,+$/,'')===w));
  A.deepEqual(faltou,[]);
});
test('dados para alertas: último da sequência, data e negação',()=>{
  const d=O.lerDados(r.secoes,HOJE);
  A.equal(d.crit.leuco,900);A.equal(d.crit.neutro,280);A.equal(d.crit.brt,2.5);A.equal(d.crit.brd,1.6);
  A.equal(d.origem.leuco,'2026-03-20');A.equal(d.crit.mucosite,'nao');A.equal(d.crit.infeccao,undefined);
  A.equal(d.registros[5].lcr,true);A.equal(!!d.registros[5].troppre,false);A.equal(d.registros[5].trop4,true);
});
test('valores ambíguos não são adivinhados',()=>{
  const c=l=>O.lerDados({lab:l},HOJE).crit;
  A.equal(c('- LEUCO 0,9 NEUT 30%').leuco,undefined);A.equal(c('- LEUCO 0,9 NEUT 30%').neutro,undefined);
  A.equal(c('- LEUCO 1,2 MIL').leuco,1200);A.equal(c('- LEUCÓCITOS: 1.200').leuco,1200);
  A.equal(c('- NEUTRÓFILOS 30% (360)').neutro,360);
  A.equal(c('- 20/03: LEUCO 5000\n- 18/03: LEUCO 700').leuco,5000);
  A.equal(c('- BT/BD 2,3/1,5').brd,1.5);
});
test('D1 de antibiótico não é D1 do protocolo; D12 de indução é',()=>{
  A.equal(O.organizar('MUC: MEROPENEM D1 (10/03)',HOJE).info.d1,null);
  A.equal(O.organizar('Paciente no D12 de indução GBTLI',HOJE).info.d1,'2026-03-10');
  A.equal(O.organizar('GBTLI D1 10/03\nInício da indução em 12/03',HOJE).info.d1,null);
});
test('vazio: tudo em branco com rótulos, sem marcador e sem nega',()=>{
  const v=O.organizar('',HOJE),t=O.montarTexto(v.secoes,HOJE);
  O.SECOES.filter(s=>s.titulo).forEach(s=>A.ok(t.includes('# '+s.titulo),s.titulo));
  A.doesNotMatch(t,/PREENCHER|___|NEGA/);A.match(t,/- ALERGIAS:/);A.match(t,/TAX:/);A.match(t,/- TIPO:/);
  A.ok(O.pendencias('controles',v.secoes.controles)>=8);
});
test('etapa futura não conta como pendência',()=>{
  const s=O.organizar('D1 GBTLI 20/03',HOJE).secoes;
  A.match(s.acomp,/D5 \(24\/03\/2026\):/);A.equal(O.pendencias('acomp',s.acomp,HOJE),0);
});
test('ida e volta estável, com data ajustada',()=>{
  const b=O.organizar(T,HOJE);A.equal(O.montarTexto(b.secoes,b.info.data),T);A.deepEqual(b.naoClassificado,[]);
  const aj=P.calendario('2026-03-10',{12:'2026-03-25',42:'2026-04-22'});
  const t2=O.montarTexto(O.atualizarProtocolo(r.secoes,aj,HOJE,'2026-03-10'),HOJE),c=O.organizar(t2,HOJE);
  A.equal(c.info.datas[12],'2026-03-25');A.equal(c.info.datas[42],'2026-04-22');A.equal(O.montarTexto(c.secoes,HOJE),t2);
  const v=O.montarTexto(O.organizar('',HOJE).secoes,HOJE);A.equal(O.montarTexto(O.organizar(v,HOJE).secoes,HOJE),v);
});
test('título desconhecido e texto solto vão para a caixa',()=>{
  const x=O.organizar('Paciente do leito azul\n# FISIOTERAPIA\nSessão de manhã\n# CONDUTAS\n- manter',HOJE);
  A.match(x.naoClassificado.join('|'),/leito azul/i);A.match(x.naoClassificado.join('|'),/FISIOTERAPIA[\s\S]*Sess/i);
  A.match(x.secoes.condutas,/MANTER/);
});
test('modelo em branco com lacunas sai em branco',()=>{
  const x=O.organizar('DIH: __º (__/__/____) | LEITO: ___\n# ESTRATIFICAÇÃO DE RISCO\n- BAIXO RISCO PROVISÓRIO / RISCO INTERMEDIÁRIO / ALTO RISCO (ESTRATIFICADO EM __/__)\n# CULTURAS\n- URC (__/__/__): ___\n# PARECERES DE ESPECILISTA:\n-',HOJE);
  const t=O.montarTexto(x.secoes,HOJE);A.doesNotMatch(t,/_|ESPECILISTA/);A.match(x.secoes.risco,/^- GRUPO DE RISCO:/);A.equal(x.info.risco,null);A.deepEqual(x.naoClassificado,[]);
});
