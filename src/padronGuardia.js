import {buscarEnPadron,tokensNombre} from './padronMatch';

// ---------- Nombres ----------
export const claveNombre=n=>tokensNombre(n).sort().join(' ');
const vacio=v=>v===undefined||v===null||String(v).trim()==='';
const ts=v=>String(v||'');

// ---------- Qué tan completo está un registro (para elegir cuál conservar al fusionar) ----------
export function completitud(p={}){
  let n=0;
  if(!vacio(p.idParticipante))n+=4;
  if(!vacio(p.expedienteUrl))n+=2;
  if(p.expedienteEstado==='Completo')n+=2;
  for(const k of ['sucursal','telefono','correo','area','observaciones'])if(!vacio(p[k]))n+=1;
  return n;
}
export function elegirPrincipal(registros=[]){
  return [...registros].sort((a,b)=>completitud(b)-completitud(a)||ts(a.creadoEn).localeCompare(ts(b.creadoEn))||ts(a.idParticipante).localeCompare(ts(b.idParticipante))||ts(a.docId).localeCompare(ts(b.docId)))[0];
}

// ---------- Estado de una persona frente al padrón (para mostrar y para vincular) ----------
// Devuelve {hit, estado, candidatos}. Si el nombre aparece repetido en el padrón se usa el registro más completo.
export function estadoEnPadron(nombre,padron=[],temporada=new Date().getFullYear()){
  const m=buscarEnPadron({},padron,nombre,temporada);
  if(m.estado==='en_padron')return {hit:m.persona,estado:'Registrado en padrón',candidatos:[]};
  if(m.estado==='ambiguo')return {hit:elegirPrincipal(m.candidatos),estado:'Registrado en padrón',candidatos:[],duplicado:true};
  if(m.estado==='similar')return {hit:null,estado:'Posible coincidencia',candidatos:m.candidatos};
  return {hit:null,estado:'No registrado',candidatos:[]};
}

// ---------- Decidir si se puede crear un socio nuevo (usa ventanas de confirmación) ----------
// Devuelve {accion:'existente',persona} | {accion:'crear'} | {accion:'cancelar'}
export function decidirAlta(nombre,padron=[],temporada=new Date().getFullYear(),{confirmarExactos=false}={}){
  const m=buscarEnPadron({},padron,nombre,temporada);
  const lista=c=>c.map(p=>`• ${p.nombre} · ID ${p.idParticipante||'sin ID'}${p.sucursal?` · ${p.sucursal}`:''}${p.temporada?` · ${p.temporada}`:''}`).join('\n');
  if(m.estado==='en_padron'||m.estado==='ambiguo'){
    const cands=m.estado==='ambiguo'?m.candidatos:[m.persona];
    const principal=elegirPrincipal(cands);
    if(!confirmarExactos)return {accion:'existente',persona:principal};
    if(window.confirm(`⚠ ${nombre}\n\nYa existe en el padrón:\n${lista(cands)}\n\n¿Es la MISMA persona?\n\nAceptar = usar el registro que ya existe (no se crea otro).\nCancelar = NO es la misma persona.`))return {accion:'existente',persona:principal};
    return window.confirm(`Confirma: "${nombre}" NO es la misma persona que ya está registrada.\n\n¿Crear un registro nuevo con un ID nuevo?`)?{accion:'crear'}:{accion:'cancelar'};
  }
  if(m.estado==='similar'){
    const c=m.candidatos;
    if(c.length===1){
      if(window.confirm(`⚠ ${nombre}\n\nHay un socio con nombre parecido:\n${lista(c)}\n\n¿Es la MISMA persona?\n\nAceptar = usar el registro que ya existe.\nCancelar = no es la misma persona.`))return {accion:'existente',persona:c[0]};
    }else{
      const resp=window.prompt(`⚠ ${nombre}\n\nHay varios socios con nombre parecido:\n${lista(c)}\n\nEscribe el ID del socio que es la misma persona.\nDéjalo vacío si NO es ninguno de ellos.`);
      if(resp===null)return {accion:'cancelar'};
      const elegido=c.find(p=>String(p.idParticipante||'').trim().toLowerCase()===String(resp).trim().toLowerCase());
      if(elegido)return {accion:'existente',persona:elegido};
    }
    return window.confirm(`Confirma: "${nombre}" NO es la misma persona que los registros mostrados.\n\n¿Crear un registro nuevo con un ID nuevo?`)?{accion:'crear'}:{accion:'cancelar'};
  }
  return {accion:'crear'};
}

// ---------- Duplicados ya existentes ----------
// Grupos de registros que parecen la misma persona: mismo nombre (sin importar acentos ni orden) o mismo ID.
export function agruparDuplicados(padron=[]){
  const padre=new Map();
  const find=x=>{while(padre.get(x)!==x){padre.set(x,padre.get(padre.get(x)));x=padre.get(x);}return x;};
  const union=(a,b)=>{const ra=find(a),rb=find(b);if(ra!==rb)padre.set(ra,rb);};
  padron.forEach(p=>padre.set(p.docId,p.docId));
  const porNombre=new Map(),porId=new Map();
  padron.forEach(p=>{
    const k=claveNombre(p.nombre);
    if(k&&tokensNombre(p.nombre).length>=2){if(porNombre.has(k))union(p.docId,porNombre.get(k));else porNombre.set(k,p.docId);}
    const id=String(p.idParticipante||'').trim().toLowerCase();
    if(id){if(porId.has(id))union(p.docId,porId.get(id));else porId.set(id,p.docId);}
  });
  const grupos=new Map();
  padron.forEach(p=>{const r=find(p.docId);if(!grupos.has(r))grupos.set(r,[]);grupos.get(r).push(p);});
  return [...grupos.values()].filter(g=>g.length>1).map(registros=>{
    const principal=elegirPrincipal(registros);
    return {registros,principal,duplicados:registros.filter(r=>r.docId!==principal.docId),temporadasDistintas:new Set(registros.map(r=>String(r.temporada||''))).size>1};
  }).sort((a,b)=>b.registros.length-a.registros.length);
}

// Une los datos de los duplicados en el registro principal (solo llena lo que esté vacío).
export function fusionarCampos(principal,duplicados=[]){
  const m={...principal};
  for(const d of duplicados){
    for(const [k,v] of Object.entries(d)){
      if(k==='docId'||k==='creadoEn')continue;
      if(k==='observaciones'){m.observaciones=[m.observaciones,v].filter(x=>!vacio(x)).filter((x,i,a)=>a.indexOf(x)===i).join(' | ');continue;}
      if(k==='expedienteEstado'){if(v==='Completo')m.expedienteEstado='Completo';else if(vacio(m.expedienteEstado))m.expedienteEstado=v;continue;}
      if(vacio(m[k])&&!vacio(v))m[k]=v;
    }
  }
  if(!vacio(m.idParticipante)&&!vacio(m.sucursal))m.validacionPadron='';
  return m;
}

// Mapa "duplicado -> registro que se conserva", para redirigir las referencias.
export function construirMapa(grupos=[]){
  const porDocId=new Map(),porId=new Map();
  grupos.forEach(({principal,duplicados})=>duplicados.forEach(d=>{
    porDocId.set(d.docId,principal);
    const id=String(d.idParticipante||'').trim().toLowerCase();
    if(id&&id!==String(principal.idParticipante||'').trim().toLowerCase())porId.set(id,principal);
  }));
  return {porDocId,porId};
}
const destino=(mapa,docId,id)=>{
  if(docId&&mapa.porDocId.has(docId))return mapa.porDocId.get(docId);
  const k=String(id||'').trim().toLowerCase();
  return k&&mapa.porId.has(k)?mapa.porId.get(k):null;
};

// Campos a actualizar en un documento de otra colección que apuntaba a un duplicado (o null si no cambia nada).
export function remapearDocumento(coleccion,data={},mapa){
  if(coleccion==='actividades'){
    let cambio=false;
    const participantes=(data.participantes||[]).map(r=>{
      const p=destino(mapa,r.docId,r.idParticipante);
      if(!p)return r;
      cambio=true;
      return {...r,docId:p.docId,idParticipante:p.idParticipante||r.idParticipante||''};
    });
    return cambio?{participantes}:null;
  }
  const p=destino(mapa,data.participanteDocId,data.idParticipante);
  if(!p)return null;
  const upd={idParticipante:p.idParticipante||data.idParticipante||''};
  if('participanteDocId' in data||coleccion==='solicitudes')upd.participanteDocId=p.docId;
  return upd;
}
