// RNCWEB
import {produtos,servicos,acessorios,avaliacoes,filtrar,linkWhats,dinheiro,negocio} from '../data/comercial.js';
import {telefoneSVG,seta} from './arte.js';
export function iniciarComercio(){
 const $=s=>document.querySelector(s),form=$('#orcamento'),filtros=$('#filtros'),dlg=$('#dialog'),selected=new Set(),cores=new Map();
 function filter(){
 const result=filtrar(produtos,Object.fromEntries(new FormData(filtros))),list=$('#produtos');
 const ids=new Set(result.map(p=>p.id));for(const el of list.children)el.hidden=!ids.has(el.dataset.product);
 for(const p of result)list.append(list.querySelector('[data-product="'+p.id+'"]'));
 $('#total').textContent=result.length+' aparelho(s)';$('#vazio').hidden=!!result.length;
 }
 filtros.addEventListener('input',filter);filtros.addEventListener('reset',()=>requestAnimationFrame(filter));filter();
 function comparison(){const b=$('#comparar');b.disabled=selected.size<2;b.textContent='Comparar ('+selected.size+'/3)';document.querySelectorAll('[data-comparar]').forEach(c=>c.disabled=selected.size>=3&&!c.checked)}
 $('#produtos').addEventListener('change',e=>{if(e.target.matches('[data-comparar]')){const id=e.target.dataset.comparar;if(e.target.checked)selected.add(id);else selected.delete(id);comparison()}});
 $('#comparar').onclick=()=>{const items=produtos.filter(p=>selected.has(p.id));$('#dialog-content').innerHTML='<h3>Compare os aparelhos</h3><table><thead><tr><th>Característica</th>'+items.map(p=>'<th>'+p.nome+'</th>').join('')+'</tr></thead><tbody>'+[['Tela','tela'],['Processador','chip'],['Capacidade (GB)','gb'],['Condição','condicao'],['Preço à vista','preco']].map(([t,k])=>'<tr><th>'+t+'</th>'+items.map(p=>'<td>'+(k==='preco'?dinheiro(p[k]):p[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table>';dlg.showModal()};
 $('#fechar').onclick=()=>dlg.close();
 $('#produtos').addEventListener('click',e=>{const id=e.target.closest('[data-detalhe]')?.dataset.detalhe;if(!id)return;const p=produtos.find(x=>x.id===id);
 $('#dialog-content').innerHTML=`<small>${p.marca} · ${p.condicao}</small><h3>${p.nome}</h3><div class="mini">${telefoneSVG(p.marca,cores.get(id)||p.cores[0])}</div><p>${p.tela} · ${p.chip} · ${p.gb} GB</p><p>${dinheiro(p.preco)} à vista ou 10 × ${dinheiro(p.preco/10)}. Condições demonstrativas. ${p.disponivel?'Disponível na demonstração.':'Sob consulta na demonstração.'}</p><label>Cor<select id="cor">${p.cores.map(c=>'<option>'+c+'</option>').join('')}</select></label><a href="#contato" class="btn" id="consultar">Consultar aparelho ${seta}</a>`;
 const cor=$('#cor');cor.value=cores.get(id)||p.cores[0];cor.onchange=()=>{cores.set(id,cor.value);const art=telefoneSVG(p.marca,cor.value);$('#dialog-content .mini').innerHTML=art;document.querySelector('[data-product="'+id+'"] .mini').innerHTML=art};
 $('#consultar').onclick=()=>{contexto('Consulta de produto','Consultar '+p.nome+', '+cor.value+', '+p.gb+' GB.',p.marca,p.nome);dlg.close()};dlg.showModal()});
 function contexto(servico,problema='',marca='',modelo=''){form.elements.servico.value=servico;form.elements.problema.value=problema;form.elements.marca.value=marca;form.elements.modelo.value=modelo;$('#resultado').hidden=true}
 const svc=$('#servico');svc.onchange=()=>$('#descricao').textContent=servicos[svc.selectedIndex][1];
 $('[data-reparo]').onclick=()=>contexto(svc.value);
 $('[data-intencao]').onclick=()=>contexto('Avaliação técnica');
 const acc=$('#acessorio');function acessorio(){const [,desc,compat,valor]=acessorios[acc.selectedIndex];$('#acc-info').textContent=desc+' '+compat+' Valor demonstrativo de '+dinheiro(valor)+'.'}acc.onchange=acessorio;acessorio();
 $('[data-acessorio]').onclick=()=>contexto('Compatibilidade de acessório','Quero conferir a compatibilidade do acessório: '+acc.value+'.');
 let review=0;document.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>{review=(review+Number(b.dataset.review)+avaliacoes.length)%avaliacoes.length;const [nome,servico,txt]=avaliacoes[review];$('#depoimento blockquote').textContent=txt;$('#depoimento p').textContent=nome+' · '+servico;window.dispatchEvent(new CustomEvent('rnc:review',{detail:review}))});
 form.oninput=e=>{e.target.setCustomValidity('');$('#resultado').hidden=true};
 form.onsubmit=e=>{e.preventDefault();for(const input of form.querySelectorAll('[required]')){if(!input.value.trim()){input.setCustomValidity('Informe este dado para continuar.');input.reportValidity();return}}
 const data=new FormData(form);const msg='Olá, RNCWEB!\n'+[['Nome','nome'],['Marca','marca'],['Modelo','modelo'],['Serviço','servico'],['Motivo','problema'],['Informação adicional','adicional']].filter(([,k])=>data.get(k)?.trim()).map(([l,k])=>l+': '+data.get(k).trim()).join('\n');
 $('#mensagem').value=msg;const link=linkWhats(negocio.whatsapp,msg);$('#whats').hidden=!link;if(link)$('#whats').href=link;$('#resultado').hidden=false;$('#aviso').textContent='';$('#mensagem').focus()};
 $('#copiar').onclick=async()=>{try{await navigator.clipboard.writeText($('#mensagem').value);$('#aviso').textContent=' Mensagem copiada.'}catch{$('#mensagem').select();$('#aviso').textContent=' Texto selecionado para copiar.'}};
}

