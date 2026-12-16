// Utilidades compartidas por el editor de formularios y el formulario público.
export const OPERADORES=[['igual','Es igual a'],['diferente','Es diferente de'],['mayor','Es mayor que'],['menor','Es menor que'],['mayorIgual','Es mayor o igual que'],['menorIgual','Es menor o igual que'],['contiene','Contiene'],['noContiene','No contiene'],['empieza','Empieza con'],['termina','Termina con'],['vacio','Está vacío'],['noVacio','No está vacío']];

const norm=v=>String(v??'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');

export function compararCondicion(actual,operador,esperado){
  const a=String(actual??'').trim(), b=String(esperado??'').trim();
  const na=Number(a.replace(/[$,\s]/g,'')), nb=Number(b.replace(/[$,\s]/g,''));
  const num=a!==''&&b!==''&&!Number.isNaN(na)&&!Number.isNaN(nb);
  switch(operador){
    case 'diferente': return norm(a)!==norm(b);
    case 'mayor': return num?na>nb:norm(a)>norm(b);
    case 'menor': return num?na<nb:norm(a)<norm(b);
    case 'mayorIgual': return num?na>=nb:norm(a)>=norm(b);
    case 'menorIgual': return num?na<=nb:norm(a)<=norm(b);
    case 'contiene': return norm(a).includes(norm(b));
    case 'noContiene': return !norm(a).includes(norm(b));
    case 'vacio': return a==='';
    case 'noVacio': return a!=='';
    case 'empieza': return norm(a).startsWith(norm(b));
    case 'termina': return norm(a).endsWith(norm(b));
    default: return norm(a)===norm(b);
  }
}

// Ordena las preguntas y junta las de la misma sección (cada sección aparece donde apareció su primera pregunta).
export function agruparSecciones(campos){
  const base=[...(campos||[])].sort((a,b)=>(a.orden||0)-(b.orden||0));
  const orden=[];
  base.forEach(c=>{const s=c.seccion||'';if(!orden.includes(s))orden.push(s);});
  return orden.flatMap(s=>base.filter(c=>(c.seccion||'')===s));
}

// Posición del destino de un salto: fin/cierre, una sección ("sec:Nombre") o una pregunta.
function destinoIdx(campos,d){
  if(d==='__fin'||d==='__cerrar')return campos.length;
  if(typeof d==='string'&&d.startsWith('sec:')){const n=d.slice(4);return campos.findIndex(c=>(c.seccion||'')===n);}
  return campos.findIndex(c=>c.id===d);
}

// `campos` debe venir ya ordenado con agruparSecciones. Devuelve el conjunto de ids que se omiten.
export function camposOcultos(campos,saltos,valores){
  const ocultos=new Set();
  const idx=id=>campos.findIndex(c=>c.id===id);
  const ordenados=[...(saltos||[])].filter(s=>idx(s.campoSi)>=0).sort((x,y)=>idx(x.campoSi)-idx(y.campoSi));
  for(const s of ordenados){
    if(ocultos.has(s.campoSi))continue; // una pregunta omitida no dispara saltos
    if(!compararCondicion(valores?.[s.campoSi],s.operador||'igual',s.valorSi))continue;
    const i=idx(s.campoSi), j=destinoIdx(campos,s.destino);
    if(j<0||j<=i)continue;
    for(let k=i+1;k<j;k++)ocultos.add(campos[k].id);
  }
  return ocultos;
}

// Condicionantes automáticas: si se cumple la condición, completa otro campo.
export function aplicarReglasForm(campos,reglas,valores){
  const next={...(valores||{})};
  for(const r of (reglas||[])){
    if(compararCondicion(next[r.campoSi],r.operador||'igual',r.valorSi)&&(campos||[]).some(c=>c.id===r.campoEntonces)){
      next[r.campoEntonces]=String(r.valorEntonces??'');
    }
  }
  return next;
}

// Si alguna respuesta cierra el formulario, devuelve el mensaje que debe verse (o '' si no hay cierre).
export function cierreForzado(campos,saltos,valores,ocultos){
  const idx=id=>campos.findIndex(c=>c.id===id);
  const ordenados=[...(saltos||[])].filter(s=>s.destino==='__cerrar'&&idx(s.campoSi)>=0).sort((x,y)=>idx(x.campoSi)-idx(y.campoSi));
  for(const s of ordenados){
    if(ocultos&&ocultos.has(s.campoSi))continue;
    if(compararCondicion(valores?.[s.campoSi],s.operador||'igual',s.valorSi))return s.mensaje||'Tu solicitud no cumple con los criterios establecidos.';
  }
  return '';
}
