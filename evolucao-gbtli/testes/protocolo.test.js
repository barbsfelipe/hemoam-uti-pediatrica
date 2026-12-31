const test=require('node:test'),A=require('node:assert/strict');
const P=require('../protocolo.js');
const base={d1:'2026-03-10',hoje:'2026-03-21',risco:null,crit:{},registros:{},texto:''};
const ctx=o=>{const c={...base,...o};c.datas=P.calendario(c.d1,c.ajustes);return c};
const tudo=as=>JSON.stringify(as);
test('calendário do documento',()=>{
  const c=P.calendario('2026-03-10');
  A.deepEqual([5,11,12,19,26,29,37,42,49].map(n=>c[n]),['2026-03-14','2026-03-20','2026-03-21','2026-03-28','2026-04-04','2026-04-07','2026-04-15','2026-04-20','2026-04-27']);
  A.equal(P.calendario('2026-03-10',{12:'2026-03-25'})[12],'2026-03-25');
  A.equal(P.calendario('2026-03-10',{12:'2026-03-25'})[19],'2026-03-28');
});
test('datas inválidas e sem ano',()=>{
  A.equal(P.lerData('31/02','2026-03-01'),null);
  A.equal(P.lerData('28/12','2027-01-03'),'2026-12-28');
  A.equal(P.lerData('5/3/26','2026-03-10'),'2026-03-05');
});
test('limites do D12',()=>{
  const ok={leuco:1001,neutro:301,brt:2,brd:1.4,mucosite:'nao',infeccao:'nao'};
  A.deepEqual(P.postergarD12(ok),{motivos:[],faltam:[]});
  A.equal(P.postergarD12({...ok,leuco:1000}).motivos.length,1);
  A.equal(P.postergarD12({...ok,neutro:300}).motivos.length,1);
  A.equal(P.postergarD12({...ok,brt:2.1}).motivos.length,0);
  A.equal(P.postergarD12({...ok,brt:2.1,brd:1.5}).motivos.length,1);
  A.equal(P.postergarD12({}).faltam.length,6);
  A.equal(P.postergarD12({leuco:0}).motivos.length,1);
});
test('D12: critério vem primeiro e dado faltante aparece',()=>{
  const a=P.alertas(ctx({crit:{neutro:280}}));
  A.equal(a[0].nivel,'critico'); A.match(tudo(a[0]),/280/); A.match(tudo(a[0]),/leucócitos/);
  const n=['critico','atrasado','hoje','proximo'],i=a.map(x=>n.indexOf(x.nivel));
  A.deepEqual(i,[...i].sort());
  A.doesNotMatch(tudo(a),/não realizad/i);
});
test('DRM',()=>{
  A.equal(P.lerDRM('0,1%').alta,true); A.equal(P.lerDRM('0,09%').alta,false);
  A.equal(P.lerDRM('< 0,1%').alta,false); A.equal(P.lerDRM('NEGATIVA').alta,false);
  A.equal(P.lerDRM('AGUARDA').alta,null); A.equal(P.lerDRM(''),null);
  const h={hoje:'2026-04-20'};
  A.match(tudo(P.alertas(ctx({...h,drm:P.lerDRM('0,5%')}))),/Acrescentar PEG/);
  A.match(tudo(P.alertas(ctx({...h,drm:null}))),/falta.*DRM do D19/i);
  A.equal(P.alertas(ctx({...h,drm:P.lerDRM('0,01%')})).filter(x=>x.nivel==='critico').length,0);
});
test('D49 e D26 por risco',()=>{
  const d=r=>tudo(P.alertas(ctx({hoje:'2026-04-27',risco:r})).filter(x=>x.nivel==='hoje'));
  ['baixo','baixo-provisorio','baixo-verdadeiro'].forEach(r=>{
    A.match(d(r),/Exames gerais/);A.doesNotMatch(d(r),/LCR|Mielograma|DRM/);
    A.equal(P.alertas(ctx({hoje:'2026-04-28',risco:r})).filter(x=>/^D49/.test(x.titulo)).length,0);
  });
  ['alto','intermediario'].forEach(r=>{A.match(d(r),/LCR[\s\S]*Mielograma[\s\S]*DRM/);A.doesNotMatch(d(r),/só se risco/);});
  A.match(d(null),/LCR \(só se risco intermediário ou alto\)/);
  const e=r=>tudo(P.alertas(ctx({hoje:'2026-04-04',risco:r,crit:{leuco:1000,neutro:300}})).filter(x=>x.nivel==='hoje'));
  A.match(e('baixo-verdadeiro'),/Mielograma/); A.doesNotMatch(e('alto'),/Mielograma/);
});
test('pareceres sem registro e fim da indução',()=>{
  const a=tudo(P.alertas(ctx({texto:'PARECER ODONTOLOGIA OK'})));
  A.match(a,/nutrição/); A.doesNotMatch(a,/odontologia/);
  A.match(tudo(P.alertas(ctx({hoje:'2026-05-10'}))),/só a indução/);
});
