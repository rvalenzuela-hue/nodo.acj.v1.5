// Verifica si la persona de una solicitud ya está en el padrón de socios.
// Estados: en_padron | similar | ambiguo | no_esta | sin_nombre | padron_vacio
const PARTICULAS=new Set(['de','del','la','las','los','y','e']);
const limpia=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\s]/g,' ');
export const tokensNombre=s=>[...new Set(limpia(s).split(/\s+/).filter(t=>t&&!PARTICULAS.has(t)))];
const clave=s=>tokensNombre(s).sort().join(' ');

export function buscarEnPadron(x,padron=[],nombre='',temporada=new Date().getFullYear()){
  if(!padron.length)return {estado:'padron_vacio'};
  // 1) Ya vinculada, o con un ID escrito en la solicitud
  if(x?.participanteDocId){const p=padron.find(q=>q.docId===x.participanteDocId);if(p)return {estado:'en_padron',persona:p,origen:'vinculada'};}
  const id=String(x?.idParticipante||'').trim().toLowerCase();
  if(id){const p=padron.find(q=>String(q.idParticipante||'').trim().toLowerCase()===id);if(p)return {estado:'en_padron',persona:p,origen:'id'};}
  // 2) Por nombre (sin importar acentos, mayúsculas ni el orden de apellidos)
  const tk=tokensNombre(nombre);
  if(tk.length<2)return {estado:'sin_nombre'};
  const k=[...tk].sort().join(' ');
  const iguales=padron.filter(q=>clave(q.nombre)===k);
  if(iguales.length){
    const deLaTemporada=iguales.filter(q=>Number(q.temporada)===Number(temporada));
    const pool=deLaTemporada.length?deLaTemporada:iguales;
    const maxT=Math.max(...pool.map(q=>Number(q.temporada)||0));
    const mejores=pool.filter(q=>(Number(q.temporada)||0)===maxT);
    if(mejores.length>1)return {estado:'ambiguo',candidatos:mejores};
    return {estado:'en_padron',persona:mejores[0],origen:'nombre',otrasTemporadas:iguales.length>1};
  }
  // 3) Nombres parecidos (posible error de captura)
  const similares=padron.map(q=>{const t=tokensNombre(q.nombre);const comun=t.filter(a=>tk.includes(a)).length;return {q,comun,min:Math.min(t.length,tk.length)};})
    .filter(r=>r.comun>=2&&r.comun>=Math.ceil(0.75*r.min)).sort((a,b)=>b.comun-a.comun).slice(0,3).map(r=>r.q);
  if(similares.length)return {estado:'similar',candidatos:similares};
  return {estado:'no_esta'};
}

export const POR_RESOLVER=['no_esta','similar','ambiguo'];

// Información que todavía falta en el registro de un socio (se calcula al momento, así se actualiza sola).
export function datosPendientesPadron(p={}){
  const f=[];
  if(!String(p.sucursal||'').trim())f.push('Sucursal (se necesita para asignar el ID)');
  if(!String(p.telefono||p.celular||'').trim())f.push('Teléfono');
  if(!String(p.correo||p.email||'').trim())f.push('Correo');
  if(!String(p.expedienteUrl||'').trim())f.push('Documentos del expediente');
  return f;
}

// ---- Sucursal de la persona, leída de las respuestas de la solicitud ----
// El padrón maneja Bácum (ID clave 01) y Caborca (ID clave 02).
export function sucursalCanon(v){
  const n=limpia(v).replace(/\s+/g,' ').trim();
  if(!n)return '';
  if(n.includes('bacum')||['01','1','bac'].includes(n))return 'Bácum';
  if(n.includes('caborca')||['02','2','cab'].includes(n))return 'Caborca';
  return '';
}
const ETIQ_AREA=['area','sucursal','centro de trabajo','centro','planta','unidad','sede','ubicacion','lugar de trabajo','donde trabaja'];
const ETIQ_EXCLUIR=['escuela','escolar','educativ','becado','alumno','estudiante','hijo','hija'];

// Devuelve {sucursal:'Bácum'|'Caborca'|'', original:'lo que contestó'}.
export function sucursalDeSolicitud(x,ordenadas){
  const resp=(ordenadas||Object.values(x?.respuestas||{})).filter(v=>v&&v.etiqueta);
  const val=v=>String(v.valor||'').trim();
  const lab=v=>limpia(v.etiqueta).replace(/\s+/g,' ').trim();
  const candidatas=resp.filter(v=>{const l=lab(v);return ETIQ_AREA.some(k=>l.includes(k))&&!ETIQ_EXCLUIR.some(k=>l.includes(k));});
  for(const v of candidatas){const c=sucursalCanon(val(v));if(c)return {sucursal:c,original:val(v)};}
  // Si la pregunta se llama distinto, se revisan las primeras respuestas (suele ser la primera pregunta del formulario)
  for(const v of resp.slice(0,3)){const n=limpia(val(v));const c=n.includes('bacum')?'Bácum':n.includes('caborca')?'Caborca':'';if(c)return {sucursal:c,original:val(v)};}
  return {sucursal:'',original:candidatas.map(val).find(Boolean)||''};
}
