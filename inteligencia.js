/* Open Finance intelligence widgets — private data rendered locally, no bank API calls in browser. */
(function(root){
'use strict';
const money=v=>Number.isFinite(Number(v))?'R$ '+Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const fmtPct=v=>Number.isFinite(v)?v.toLocaleString('pt-BR',{maximumFractionDigits:2,minimumFractionDigits:2})+'%':'—';
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=v=>Array.isArray(v)?v:[];
const val=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const sum=(a,k)=>arr(a).reduce((n,x)=>n+(val(x[k])||0),0);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Bahia'});
const daysUntil=d=>{const a=date(d);return a?Math.round((Date.parse(a+'T12:00:00Z')-Date.parse(today()+'T12:00:00Z'))/86400000):null};
const safeMoney=v=>val(v)===null?'Não informado':money(v);
const card=(title,body,extra='')=>'<section class="fi-card '+extra+'"><h3>'+title+'</h3>'+body+'</section>';
const bar=(n,d)=>'<div class="fi-bar"><i style="width:'+((d>0?Math.min(100,Math.max(0,n/d*100)):0)).toFixed(1)+'%"></i></div>';
const note=txt=>'<p class="fi-muted">'+txt+'</p>';
const empty=txt=>note(txt);
function summarize(snap){
  const investments=arr(snap.investimentos), positions=investments.filter(x=>val(x.valor)!==null);
  const withOriginal=positions.filter(x=>val(x.aplicadoOriginal)!==null);
  const original=sum(withOriginal,'aplicadoOriginal');
  const current=sum(withOriginal,'valor');
  const all=sum(positions,'valor');
  const yieldVal=current-original;
  const byInst={};
  for(const p of positions){const key=String(p.instituicao||'Desconhecida');byInst[key]=(byInst[key]||0)+(val(p.valor)||0);}
  return {positions,withOriginal,original,current,all,yieldVal,byInst,
    rate:original>0?yieldVal/original*100:null,partial:withOriginal.length!==positions.length};
}
function goalBalance(g,s){
 const asset=g.investimentoId?arr(s.investimentos).find(x=>x.id===g.investimentoId):null;
 return asset&&val(asset.valor)!==null?{valor:asset.valor,origem:'Pluggy · '+String(asset.instituicao||'investimento')}:{valor:val(g.valorAtual)||0,origem:g.investimentoId?'Posição não encontrada; valor manual':'Valor informado manualmente'};
}
function alerts(d,s,ctx){
  const a=[],age=daysUntil(s.atualizadoEm);
  if(age===null)a.push({title:'Pluggy sem sincronização',desc:'Nenhum retrato bancário disponível.'});
  else if(age>1)a.push({title:'Data de sincronização inválida',desc:'O último retrato está no futuro.'});
  else if(age< -2)a.push({title:'Pluggy desatualizada',desc:'Última atualização em '+esc(s.atualizadoEm)+' ('+Math.abs(age)+' dias).'});
  for(const c of arr(s.cartoes)){
    const due=daysUntil(c.vencimento);
    if(due!==null&&due>=0&&due<=5&&val(c.fatura)!==null&&c.fatura>0)
      a.push({title:'Cartão perto do vencimento',desc:esc(c.instituicao||c.nome||'Cartão')+' · '+money(c.fatura)+' vence em '+due+' dia(s).'});
    if(val(c.limite)>0&&val(c.fatura)>0&&c.fatura/c.limite>=0.85)
      a.push({title:'Cartão com limite comprometido',desc:esc(c.instituicao||'Cartão')+' · '+fmtPct(c.fatura/c.limite*100)+' do limite.'});
  }
  const z=summarize(s);
  if(z.all>0)for(const [bank,amount] of Object.entries(z.byInst))
    if(amount/z.all>=0.8 && Object.keys(z.byInst).length>1)
      a.push({title:'Investimentos concentrados',desc:fmtPct(amount/z.all*100)+' em '+esc(bank)+'.'});
  for(const g of arr(d.metasFinanceiras)){
    const left=daysUntil(g.prazo);
    const actual=goalBalance(g,s).valor;
    if(left!==null&&left>=0&&left<=30&&val(g.valorAlvo)>0&&actual<g.valorAlvo)
      a.push({title:'Meta próxima do prazo',desc:esc(g.nome)+' · faltam '+money(g.valorAlvo-actual)+'.'});
  }
  return a;
}
function renderDashboard(d,s,ctx){
  const a=alerts(d,s,ctx),list=a.slice(0,6);
  return card('Alertas financeiros · atualização automática',a.length?
    '<div class="fi-list">'+list.map(x=>'<div class="fi-item"><span class="fi-dot"></span><div><b>'+x.title+'</b>'+note(x.desc)+'</div></div>').join('')+'</div>':
    note('Nenhum alerta identificado com os dados disponíveis. A verificação é refeita ao abrir o app e a cada sincronização.'),'fi-wide');
}
function renderYield(d,s){
  const z=summarize(s);
  if(!z.positions.length)return card('Rentabilidade real',empty('Nenhuma posição sincronizada.'));
  const signed=z.yieldVal>=0?'+':'';
  const taxLines=z.positions.filter(p=>val(p.impostosInformados)!==null);
  const tax=taxLines.length?money(sum(taxLines,'impostosInformados')):'Indisponível';
  return card('Rentabilidade observada · posição atual',
    '<div class="fi-kpis"><div><small>Patrimônio em posições</small><strong>'+money(z.all)+'</strong></div>'+
    '<div><small>Capital original informado</small><strong>'+(z.withOriginal.length?money(z.original):'—')+'</strong></div>'+
    '<div><small>Diferença de posição</small><strong class="'+(z.yieldVal>=0?'fi-positive':'fi-negative')+'">'+(z.withOriginal.length?signed+money(z.yieldVal):'—')+'</strong></div>'+
    '<div><small>Variação sobre capital original</small><strong>'+fmtPct(z.rate)+'</strong></div></div>'+
    note('Diferença entre saldo atual e capital original nas '+z.withOriginal.length+' posições com informação disponível. Não é rentabilidade líquida comprovada: resgates, impostos e movimentações podem afetá-la.'+
      (z.partial?' Há posições sem capital original; elas ficam fora da diferença.':''))+
    '<div class="fi-mini"><span>Impostos informados pela instituição</span><b>'+tax+'</b></div>');
}
function renderConcentration(d,s){
  const z=summarize(s),rows=Object.entries(z.byInst).sort((a,b)=>b[1]-a[1]);
  if(!rows.length)return card('Diversificação e proteção',empty('Aguardando investimentos reais.'));
  const broker=rows.map(([name,amount])=>'<div class="fi-dist"><span>'+esc(name)+'</span><b>'+fmtPct(amount/z.all*100)+' · '+money(amount)+'</b>'+bar(amount,z.all)+'</div>').join('');
  const fixed=z.positions.filter(p=>p.tipo==='FIXED_INCOME'),eligible=fixed.filter(p=>['CDB','LCI','LCA','LC'].includes(p.subtipo));
  const withIssuer=eligible.filter(p=>p.emissor);
  return card('Diversificação e proteção',
    broker+'<div class="fi-mini"><span>Produtos tipicamente elegíveis ao FGC</span><b>'+eligible.length+' posição(ões)</b></div>'+
    note('Indicador educacional: CDB, LCI, LCA e LC podem estar cobertos pelo FGC, conforme emissor, titular, limites e regras aplicáveis. Não é garantia de cobertura.')+
    (eligible.length&&!withIssuer.length?note('Emissor não identificado pela conexão: não é possível calcular exposição real ao FGC com segurança.'):''));
}
function renderReconciliation(d,s){
 const z=summarize(s),ledger=d.carteira||{},known=arr(ledger.ativos),seen=new Set(arr(ledger.movimentos).map(x=>x.origem?.investimentoId).filter(Boolean));
 const mapped=new Set(known.map(a=>a.origem?.investimentoId||a.pluggyId).filter(Boolean));
 const unmatched=z.positions.filter(p=>p.id&&!mapped.has(p.id));
 const items=unmatched.map(x=>'<div class="fi-item"><span class="fi-dot"></span><div><b>'+esc(x.instituicao)+' · '+esc(x.subtipo||x.nome)+'</b>'+note(money(x.valor)+' · ainda sem correspondência confirmada na carteira')+'</div></div>').join('');
 return card('Conciliação com Claude · requer sua aprovação',
   '<p class="fi-muted">Posições pendentes de identificação: <b>'+unmatched.length+'</b>. Nenhuma diferença de saldo vira aporte ou rendimento automaticamente.</p>'+
   (items?'<div class="fi-list">'+items+'</div>':note('Nenhuma posição não vinculada identificada, ou IDs externos indisponíveis.'))+
   '<button class="fi-button" data-fi="copy-conciliation">Copiar instrução para Claude Code</button>'+
   note('O comando solicita conferir investimentos e lançamentos existentes, apresentar diferenças e perguntar antes de alterar dados privados.'));
}
function renderCards(d,s){
 const cards=arr(s.cartoes);
 const cardsPanel=card('Cartões conectados',cards.length?cards.map(c=>{
  const lim=val(c.limite),f=val(c.fatura),used=lim>0&&f!==null?f/lim*100:null;
  return '<div class="fi-card-line fi-compact-line"><div><b>'+esc(c.instituicao||'Instituição')+' · '+esc(c.nome||'Cartão')+'</b>'+
    '<small class="fi-muted">Vence '+esc(c.vencimento||'—')+' · fecha '+esc(c.fechamento||'—')+'</small></div><strong>'+safeMoney(c.fatura)+'</strong></div>'+
    (used!==null?bar(f,lim)+note(fmtPct(used)+' do limite · disponível '+safeMoney(c.limiteDisponivel)):'');
 }).join(''):empty('Nenhum cartão sincronizado.'));
 const plans=arr(d.lancamentos).filter(x=>x.tipo==='despesa'&&x.parcelas&&val(x.valor)!==null);
 // "Cruzeiro {n}/{total}" is a template for different months. Display the
 // contract's first scheduled installment, never its raw placeholders.
 const describe=x=>{
   const p=x.parcelas||{};
   const first=Number.isInteger(p.primeira)?p.primeira:1,total=Number.isInteger(p.total)?p.total:null;
   const clean=String(x.desc||'Compra parcelada').replace(/\s*\(\{n\}\/\{total\}\{ultima\}\)|\s*\{n\}\/\{total\}\{ultima\}|\s*\(\{n\}\/\{total\}\)|\s*\{n\}\/\{total\}|\s*\{ultima\}/g,'').trim();
   return {name:clean,detail:total?first+'ª de '+total+' parcelas':'Parcelas cadastradas'};
 };
 const rows=plans.map(x=>{const p=describe(x);return '<div class="fi-card-line fi-compact-line"><div><b>'+esc(p.name)+'</b><small class="fi-muted">'+esc(p.detail)+'</small></div><strong>'+money(x.valor)+'</strong></div>';}).join('');
 const subscriptions=arr(d.assinaturas?.itens);
 const subTotal=subscriptions.reduce((v,x)=>v+(val(x.valor)||0),0);
 return cardsPanel+
  '<details class="fi-details"><summary>Parcelamentos do planejamento <span>'+plans.length+' · '+money(plans.reduce((v,x)=>v+x.valor,0))+'/mês</span></summary>'+
   (rows||empty('Nenhuma parcela cadastrada.'))+
   note('Valores previstos por parcela no cadastro; a posição atual é calculada em Meu Mês. Não somar à fatura automaticamente.')+'</details>'+
  '<details class="fi-details"><summary>Assinaturas recorrentes <span>'+subscriptions.length+' · '+money(subTotal)+'/mês</span></summary>'+
  subscriptions.map(x=>'<div class="fi-card-line fi-compact-line"><b>'+esc(x.nome)+'</b><strong>'+money(x.valor)+'</strong></div>').join('')+
  note('Edição e divisão entre pessoas continuam no painel de assinaturas abaixo.')+'</details>';
}
function renderComparison(d,s,ctx){
 const z=summarize(s);
 let forecast=null,confirmed=null;
 if(ctx.m&&ctx.months?.length&&typeof ctx.m.saldosDivisao==='function'){
  const current=today().slice(0,7);
  const idx=ctx.months.findIndex(m=>{const [mon,y]=m.split('/');const names=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];return '20'+y+'-'+String(names.indexOf(mon)+1).padStart(2,'0')===current;});
  if(idx>=0){const p=ctx.m.saldosDivisao(idx); forecast=p.investidoPrevisto+p.reservaPrevisto;confirmed=p.investidoPago+p.reservaPago;}
 }
 return card('Realizado × planejado',forecast===null?
 note('O período atual está fora do horizonte do planejamento, ou não há projeção disponível.'): 
 '<div class="fi-kpis"><div><small>Planejado para aportar até hoje</small><strong>'+money(forecast)+'</strong></div>'+
 '<div><small>Marcado como transferido no app</small><strong>'+money(confirmed)+'</strong></div>'+
 '<div><small>Patrimônio investido retornado pela Pluggy</small><strong>'+money(z.all)+'</strong></div>'+
 '<div><small>Diferença patrimonial vs aportes planejados</small><strong>'+money(z.all-forecast)+'</strong></div></div>'+bar(z.all,forecast)+
 note('Comparação de grandezas diferentes: projeção de aportes acumulados versus saldo de investimentos. Rendimentos, resgates, instituições ausentes e datas de início podem explicar a diferença. Não a trate automaticamente como ganho ou atraso.'),
 'fi-wide');
}
function renderGoals(d,s){
 const goals=arr(d.metasFinanceiras);
 const list=goals.length?goals.map(g=>{
  const target=val(g.valorAlvo)||0,linked=goalBalance(g,s),actual=linked.valor;
  return '<div class="fi-goal"><div class="fi-card-line"><div><strong>'+esc(g.nome)+'</strong>'+note('Prazo: '+esc(g.prazo||'não definido')+' · '+esc(linked.origem))+'</div><strong>'+money(actual)+' / '+money(target)+'</strong></div>'+
  bar(actual,target)+'<div class="fi-actions"><button type="button" data-fi="goal-link" data-id="'+esc(g.id)+'">'+(g.investimentoId?'Trocar vínculo':'Vincular investimento')+'</button><button type="button" data-fi="goal-value" data-id="'+esc(g.id)+'">Valor manual</button><button type="button" data-fi="goal-delete" data-id="'+esc(g.id)+'">Excluir</button></div></div>';
 }).join(''):empty('Nenhuma meta cadastrada. Crie uma para separar a reserva, a viagem, o MacBook ou o carro sem contar um saldo duas vezes.');
 return card('Metas · valores confirmados',
  '<div class="fi-list">'+list+'</div><form class="fi-goal-form" id="fiGoalForm">'+
  '<input name="nome" maxlength="70" placeholder="Nome da meta" required aria-label="Nome da meta">'+
  '<input name="valorAlvo" type="number" min="0.01" step="0.01" placeholder="Meta R$" required aria-label="Valor desejado">'+
  '<input name="prazo" type="date" aria-label="Prazo">'+
  '<button class="fi-button" type="submit">Adicionar meta</button></form>'+
  note('Vincule uma posição da Pluggy a uma única meta com sua confirmação. Sem vínculo, o valor fica manual; metas não se somam novamente ao patrimônio.'));
}
function render(view,d,ctx){
 if(!d)return;
 const s=d.openFinance||{},map={
 'dashboard':[],
 'confirmar':[],
 'open-finance':[['fi-yield',()=>'<details class="fi-details"><summary>Rentabilidade e impostos <span>Detalhes</span></summary>'+renderYield(d,s)+'</details>'],['fi-diversification',()=>'<details class="fi-details"><summary>Diversificação e FGC <span>Detalhes</span></summary>'+renderConcentration(d,s)+'</details>'],['fi-reconciliation',()=>'<details class="fi-details"><summary>Conciliação pendente <span>Revisar</span></summary>'+renderReconciliation(d,s)+'</details>']],
 'investimentos':[['fi-goals',()=>renderGoals(d,s)],['fi-invest-reconcile',()=>renderReconciliation(d,s)]],
 'assinaturas':[['fi-cards',()=>renderCards(d,s)]],
 'simulacao':[['fi-comparison',()=>renderComparison(d,s,ctx)]]
 };
 for(const [id,fn] of (map[view]||[])){
  const el=document.getElementById(id);if(el)el.innerHTML=fn();
 }
}
function setup(getContext,save){
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-fi]');if(!b)return;
  const {dados,view,m,months}=getContext();if(!dados)return;
  if(b.dataset.fi==='copy-conciliation'){
   const prompt='Concilie os investimentos Nubank, Mercado Pago e PicPay via Pluggy MCP com data/financas.json deste repositório privado. Não use saldos de contas, não infira rendimento por diferença, identifique posições por id e apresente novos aportes, resgates e rendimentos com origem comprovada. Pergunte antes de cada inclusão ou vinculação. Valide JSON e testes antes de salvar.';
   if(navigator.clipboard?.writeText)navigator.clipboard.writeText(prompt).then(()=>{b.textContent='Instrução copiada';}).catch(()=>window.prompt('Copie a instrução:',prompt));
   else window.prompt('Copie a instrução:',prompt);
  }
  if(b.dataset.fi==='goal-delete'){
   const goal=arr(dados.metasFinanceiras).find(g=>g.id===b.dataset.id);
   if(goal&&window.confirm('Excluir meta '+goal.nome+'?')){
    dados.metasFinanceiras=dados.metasFinanceiras.filter(g=>g.id!==goal.id);
    save('remove meta '+goal.nome);render(view,dados,{m,months});
   }
  }
  if(b.dataset.fi==='goal-link'){
    const goal=arr(dados.metasFinanceiras).find(g=>g.id===b.dataset.id);if(!goal)return;
    const used=new Set(arr(dados.metasFinanceiras).filter(g=>g.id!==goal.id).map(g=>g.investimentoId).filter(Boolean));
    const available=arr(dados.openFinance?.investimentos).filter(p=>p.id&&!used.has(p.id));
    const choices=available.map((p,i)=>(i+1)+'. '+String(p.instituicao)+' · '+String(p.subtipo||p.nome)+' · '+money(p.valor));
    const answer=window.prompt('Escolha o número da posição para '+goal.nome+'; 0 para remover vínculo:\n0. Sem vínculo\n'+(choices.join('\n')||'Nenhuma posição disponível'),goal.investimentoId?String(available.findIndex(p=>p.id===goal.investimentoId)+1):'0');
    if(answer===null)return;
    const idx=Number(answer);
    if(!Number.isInteger(idx)||idx<0||idx>available.length){window.alert('Seleção inválida.');return;}
    if(idx>0){const p=available[idx-1];if(!window.confirm('Vincular '+p.instituicao+' ('+money(p.valor)+') à meta '+goal.nome+'?'))return;goal.investimentoId=p.id;}
    else delete goal.investimentoId;
    save('altera vínculo bancário da meta '+goal.nome);render(view,dados,{m,months});
  }
  if(b.dataset.fi==='goal-value'){
   const goal=arr(dados.metasFinanceiras).find(g=>g.id===b.dataset.id);if(!goal)return;
   const v=window.prompt('Valor efetivamente reservado para '+goal.nome+' (R$). Sem incluir saldo de conta:',String(goal.valorAtual||0));
   if(v===null)return;
   const n=Number(v.replace(',','.'));if(!Number.isFinite(n)||n<0){window.alert('Informe um valor válido.');return;}
   goal.valorAtual=Math.round(n*100)/100;save('atualiza valor reservado em '+goal.nome);render(view,dados,{m,months});
  }
 });
 document.addEventListener('submit',ev=>{
  if(ev.target.id!=='fiGoalForm')return;
  ev.preventDefault();
  const {dados,view,m,months}=getContext();if(!dados)return;
  const fd=new FormData(ev.target);
  const nome=String(fd.get('nome')||'').trim(),valor=Number(fd.get('valorAlvo')),prazo=String(fd.get('prazo')||'');
  if(!nome||nome.length>70||!(valor>0)||!Number.isFinite(valor)||(prazo&&!date(prazo))){window.alert('Revise a meta e o valor.');return;}
  if(!Array.isArray(dados.metasFinanceiras))dados.metasFinanceiras=[];
  const id=(crypto?.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(36).slice(2));
  dados.metasFinanceiras.push({id,nome,valorAlvo:Math.round(valor*100)/100,valorAtual:0,...(prazo?{prazo}:{})});
  save('cria meta '+nome);render(view,dados,{m,months});
 });
}
root.FinIntel={render,setup,summarize,alerts};
})(window);
