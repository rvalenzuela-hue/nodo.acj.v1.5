import React,{useEffect,useMemo,useRef,useState} from 'react';
import {collection,deleteDoc,doc,getDocs,setDoc,updateDoc} from 'firebase/firestore';
import {auth,db} from './firebase';
import {nextParticipantId} from './idService';
import BecasModule from './BecasModule';
import GastosModule from './GastosModule';
import {printRecords,toggleSelection,selectAll} from './recordTools';
import * as XLSX from 'xlsx';
import {resumirSolicitudes,construirCompilado} from './compiladoSolicitudes';
import {buscarEnPadron,datosPendientesPadron,sucursalDeSolicitud} from './padronMatch';
import {respuestasOrdenadas} from './ordenRespuestas';
import {decidirAlta} from './padronGuardia';
import {cargarPadronFresco} from './padronFresco';
const green='#31533a',bright='#3dad2d',border='#dfe5dc',muted='#667268';
const btn=(active=false)=>({border:0,borderRadius:8,padding:'8px 11px',fontWeight:800,cursor:'pointer',background:active?bright:'#e8eee6',color:active?'#fff':green});
const norm=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
const answer=(x,keys)=>{const wanted=keys.map(norm),items=Object.values(x.respuestas||{}),val=v=>String(v?.valor||'').trim();for(const k of wanted){const v=items.find(v=>norm(v?.etiqueta)===k&&val(v));if(v)return val(v);}for(const k of wanted){const v=items.find(v=>norm(v?.etiqueta).includes(k)&&val(v));if(v)return val(v);}return '';};
const workerName=x=>answer(x,['nombre del trabajador','trabajador','nombre completo del trabajador','nombre del colaborador','colaborador','nombre completo del colaborador','nombre del empleado','empleado'])||x.trabajadorNombre||x.colaboradorNombre||'';
const centerOf=x=>answer(x,['centro','centro de trabajo','unidad','ubicacion'])||x.centro||'';
const seasonOf=x=>Number(answer(x,['temporada','año','ano','periodo'])||new Date().getFullYear())||new Date().getFullYear();
const isScholarship=(x,programas)=>norm(programas.find(p=>p.id===x.programaId)?.nombre).includes('beca');

export default function SolicitudesModule(){
 const [tab,setTab]=useState('general'),[rows,setRows]=useState([]),[programas,setProgramas]=useState([]),[actividades,setActividades]=useState([]),[artefactos,setArtefactos]=useState([]),[padron,setPadron]=useState([]),[rezagados,setRezagados]=useState([]),[filter,setFilter]=useState('Todos'),[msg,setMsg]=useState(''),[selected,setSelected]=useState(new Set()),[editingReq,setEditingReq]=useState(null);
 async function load(){const [s,p,a,r,pa,rz]=await Promise.all(['solicitudes','programas','actividades','artefactos','participantesPrima','rezagadosBecas'].map(n=>getDocs(collection(db,n)).catch(()=>({docs:[]}))));setRows(s.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>String(y.creadoEn||'').localeCompare(String(x.creadoEn||''))));setProgramas(p.docs.map(d=>({id:d.id,...d.data()})));setActividades(a.docs.map(d=>({id:d.id,...d.data()})));setArtefactos(r.docs.map(d=>({id:d.id,...d.data()})));setPadron(pa.docs.map(d=>({docId:d.id,...d.data()})));setRezagados(rz.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>String(y.actualizadoEn||'').localeCompare(String(x.actualizadoEn||''))));}
 useEffect(()=>{load()},[]);
 const visible=useMemo(()=>filter==='Todos'?rows:rows.filter(x=>x.estatus===filter),[rows,filter]);
 const selectedRows=useMemo(()=>rows.filter(x=>selected.has(x.id)),[rows,selected]);
 const printCols=[{label:'Solicitud',key:'id'},{label:'Formulario',key:'formularioNombre'},{label:'Colaborador',value:x=>workerName(x)},{label:'Estatus',key:'estatus'},{label:'ID participante',key:'idParticipante'},{label:'Respuestas',value:x=>respuestasOrdenadas(x,artefactos).map(v=>`${v.etiqueta}: ${v.valor||v.archivoNombre||''}`).join(' | ')}];
 async function removeRequest(x){if(!confirm(`¿Borrar la solicitud ${x.id}?`))return;await deleteDoc(doc(db,'solicitudes',x.id));await deleteDoc(doc(db,'rezagadosBecas',x.id)).catch(()=>{});setSelected(s=>{const n=new Set(s);n.delete(x.id);return n});if(editingReq?.id===x.id)setEditingReq(null);await load();}
 async function removeSelected(){if(!selectedRows.length||!confirm(`¿Borrar ${selectedRows.length} solicitud(es) seleccionadas?`))return;for(const x of selectedRows){await deleteDoc(doc(db,'solicitudes',x.id));await deleteDoc(doc(db,'rezagadosBecas',x.id)).catch(()=>{});}setSelected(new Set());await load();}
 function editRequest(x){setEditingReq(JSON.parse(JSON.stringify(x)));window.scrollTo({top:0,behavior:'smooth'});}
 async function saveRequestEdit(){if(!editingReq)return;await setDoc(doc(db,'solicitudes',editingReq.id),{...editingReq,actualizadoEn:new Date().toISOString(),actualizadoPor:auth.currentUser?.email||''},{merge:true});setEditingReq(null);setMsg('Solicitud actualizada.');await load();}

 async function status(x,estatus){
   const now=new Date().toISOString(),by=auth.currentUser?.email||'';
   try{
     if(isScholarship(x,programas)&&estatus==='Aprobado'){
       const nombre=workerName(x); if(!nombre)throw new Error('No se encontró el nombre del trabajador en la solicitud.');
       const m=buscarEnPadron(x,padron,nombre,seasonOf(x));
       if(m.estado==='padron_vacio')throw new Error('El padrón está vacío o no se pudo cargar, por lo que no se puede verificar a la persona.');
       if(m.estado!=='en_padron')throw new Error('Esta persona no está confirmada en el padrón de socios. Usa los botones de la alerta de la solicitud (agregar al padrón, vincular o rechazar) antes de aprobarla.');
       const existing=m.persona; const participante=existing;
       await updateDoc(doc(db,'solicitudes',x.id),{estatus,idParticipante:participante.idParticipante,participanteDocId:participante.docId,altaPadronAutomatica:!existing,actualizadoEn:now,actualizadoPor:by});
       await deleteDoc(doc(db,'rezagadosBecas',x.id)).catch(()=>{});
       setMsg(existing?`Aprobado. ${nombre} ya estaba en el padrón (${existing.idParticipante||'sin ID'}).`:`Aprobado. ${nombre} fue agregado al padrón con ID ${participante.idParticipante}.`);
     }else if(isScholarship(x,programas)&&estatus==='No aprobado'){
       await updateDoc(doc(db,'solicitudes',x.id),{estatus,actualizadoEn:now,actualizadoPor:by});
       await setDoc(doc(db,'rezagadosBecas',x.id),{...x,solicitudId:x.id,estatus:'No aprobado',nombreTrabajador:workerName(x),programaNombre:programas.find(p=>p.id===x.programaId)?.nombre||'',actividadNombre:actividades.find(a=>a.id===x.actividadId)?.nombre||'',actualizadoEn:now,actualizadoPor:by},{merge:true});
       setMsg('No aprobado. La solicitud se conservó y pasó a la lista de Rezagados; no se agregó al padrón.');
     }else{
       await updateDoc(doc(db,'solicitudes',x.id),{estatus,actualizadoEn:now,actualizadoPor:by});
       if(isScholarship(x,programas)&&estatus!=='No aprobado')await deleteDoc(doc(db,'rezagadosBecas',x.id)).catch(()=>{});
     }
     await load();
   }catch(e){console.error(e);setMsg(e.message||'No se pudo cambiar el estatus.');await load();}
 }
  const verificacion=useMemo(()=>Object.fromEntries(rows.map(x=>[x.id,buscarEnPadron(x,padron,workerName(x),seasonOf(x))])),[rows,padron]);
 const resumen=useMemo(()=>resumirSolicitudes(rows,artefactos,verificacion),[rows,artefactos,verificacion]);
 const vinculando=useRef(false);
 // Si la persona ya está en el padrón, la solicitud recibe su ID automáticamente.
 useEffect(()=>{
  const pend=rows.filter(x=>{const v=verificacion[x.id];return v?.estado==='en_padron'&&v.persona&&x.participanteDocId!==v.persona.docId;});
  if(!pend.length||vinculando.current)return;
  vinculando.current=true;
  (async()=>{try{const now=new Date().toISOString();for(const x of pend){const p=verificacion[x.id].persona;await updateDoc(doc(db,'solicitudes',x.id),{idParticipante:p.idParticipante||'',participanteDocId:p.docId,padronVerificadoEn:now});}await load();}catch(e){console.error(e);}finally{vinculando.current=false;}})();
 },[verificacion]);
 async function vincularSolicitud(x,p){
  try{await updateDoc(doc(db,'solicitudes',x.id),{idParticipante:p.idParticipante||'',participanteDocId:p.docId,actualizadoEn:new Date().toISOString(),actualizadoPor:auth.currentUser?.email||''});setMsg(`Solicitud vinculada a ${p.nombre} (ID ${p.idParticipante||'sin ID'}).`);await load();}catch(e){console.error(e);setMsg(e.message||'No se pudo vincular la solicitud.');}
 }
 async function agregarAlPadron(x){
  const nombre=workerName(x);
  if(!nombre){setMsg('No se encontró el nombre del trabajador en la solicitud, por eso no se puede agregar al padrón.');return;}
  // Se usa lo que haya llegado en la solicitud; lo que falte queda pendiente y se completa después.
  const suc=sucursalDeSolicitud(x,respuestasOrdenadas(x,artefactos)),sucursal=suc.sucursal,telefono=answer(x,['telefono','teléfono','celular','whatsapp','numero de telefono','número de teléfono']),correo=answer(x,['correo','correo electronico','correo electrónico','email','e-mail']);
  try{
   const now=new Date().toISOString(),by=auth.currentUser?.email||'',temporada=seasonOf(x);
   const dec=decidirAlta(nombre,await cargarPadronFresco(),temporada);
   if(dec.accion==='cancelar'){setMsg('No se agregó al padrón.');return;}
   if(dec.accion==='existente'){await vincularSolicitud(x,dec.persona);return;}
   const idParticipante=sucursal?await nextParticipantId(sucursal,temporada):'';
   const docId=idParticipante?idParticipante.replace(/[^a-zA-Z0-9_-]/g,'-'):`pendiente-${Date.now().toString(36)}${Math.random().toString(36).slice(2,6)}`;
   const registro={docId,idParticipante,nombre,sucursal,telefono,correo,temporada,elegible:true,estatus:'Vigente',expedienteEstado:'Incompleto',expedienteUrl:'',observaciones:'',validacionPadron:sucursal?'':(suc.original?`Pendiente: sucursal no reconocido (${suc.original})`:'Pendiente de sucursal para asignar ID'),origenAlta:'Alta desde solicitud',solicitudOrigenId:x.id,actividadOrigenId:x.actividadId||'',programaOrigenId:x.programaId||'',creadoEn:now,actualizadoEn:now,actualizadoPor:by};
   await setDoc(doc(db,'participantesPrima',docId),registro,{merge:false});
   await updateDoc(doc(db,'solicitudes',x.id),{idParticipante,participanteDocId:docId,altaPadronDesdeSolicitud:true,actualizadoEn:now,actualizadoPor:by});
   const pend=datosPendientesPadron(registro);
   setMsg(`${nombre} fue agregado al padrón${idParticipante?` con ID ${idParticipante}`:' (el ID queda pendiente hasta capturar su sucursal)'}. Su expediente ya está creado y la solicitud quedó vinculada. Información pendiente por completar: ${pend.join(', ')}.`);
   await load();
  }catch(e){console.error(e);setMsg(e.message||'No se pudo agregar al padrón.');}
 }
 async function rechazarSinPadron(x){
  if(!window.confirm('¿Rechazar esta solicitud porque la persona no está en el padrón de socios?'))return;
  await status(x,'No aprobado');
  await updateDoc(doc(db,'solicitudes',x.id),{motivoRechazo:'No está en el padrón de socios'}).catch(()=>{});
 }
 const avisoPadron=x=>{
  const v=verificacion[x.id];if(!v||v.estado==='padron_vacio')return null;
  const caja=(bg,bd,col)=>({marginTop:8,padding:10,borderRadius:9,background:bg,border:`1px solid ${bd}`,color:col,fontSize:12,lineHeight:1.5});
  if(v.estado==='en_padron'){const pend=v.persona.origenAlta==='Alta desde solicitud'?datosPendientesPadron(v.persona):[];return <div style={caja('#eef7e7','#cfe5c4',green)}><b>✓ En el padrón de socios · {v.persona.idParticipante?`ID ${v.persona.idParticipante}`:'ID pendiente (falta la sucursal)'}{v.otrasTemporadas?' · aparece también en otras temporadas':''}</b>{pend.length>0&&<div style={{marginTop:4,color:muted}}>Información pendiente en su expediente: {pend.join(' · ')}</div>}</div>;}
  if(v.estado==='sin_nombre')return <div style={caja('#f3f4f2',border,muted)}>No se encontró el nombre completo del trabajador en la solicitud, así que no se pudo verificar el padrón.</div>;
  const titulo=v.estado==='no_esta'?'Esta persona no está en el padrón de socios.':v.estado==='similar'?'No hay una coincidencia exacta en el padrón, pero hay nombres parecidos:':'El nombre coincide con varios registros del padrón en la misma temporada:';
  return <div style={caja('#fff4e5','#f0c98a','#7a4a00')}><b>⚠ {titulo}</b>
   {(v.candidatos||[]).map(p=><div key={p.docId} style={{display:'flex',gap:8,alignItems:'center',marginTop:6,flexWrap:'wrap'}}><span>{p.nombre} · ID {p.idParticipante||'sin ID'}{p.temporada?` · ${p.temporada}`:''}</span><button style={btn(false)} onClick={()=>vincularSolicitud(x,p)}>Es esta persona</button></div>)}
   {v.estado!=='ambiguo'&&<div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}><button style={btn(true)} onClick={()=>agregarAlPadron(x)}>Agregar al padrón con estos datos</button><button style={{...btn(false),background:'#b93333',color:'#fff'}} onClick={()=>rechazarSinPadron(x)}>Rechazar solicitud</button></div>}
  </div>;
 };
 function exportarCompilado(){
  if(!rows.length){setMsg('Todavía no hay solicitudes para exportar.');return;}
  XLSX.writeFile(construirCompilado(rows,{programas,actividades,artefactos,padron,nombreDe:workerName,temporadaDe:seasonOf}),`compilado_solicitudes_${new Date().toISOString().slice(0,10)}.xlsx`);
  setMsg('Excel generado: hoja Resumen y una hoja por formulario con todas las respuestas.');
 }
 const celda={padding:8,borderBottom:`1px solid ${border}`};
 const resumenBlock=<div style={{background:'#fff',border:`1px solid ${border}`,borderRadius:12,padding:14,marginBottom:12}}>
  <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap'}}><div><h3 style={{margin:'0 0 3px',color:green}}>Resumen de solicitudes</h3><div style={{fontSize:12,color:muted}}>Total recibidas: <b>{resumen.total}</b></div></div><button style={btn(true)} onClick={exportarCompilado}>Exportar compilado a Excel</button></div>
  <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}>{resumen.pendientes>0&&<span style={{padding:'6px 10px',borderRadius:999,background:'#fff4e5',color:'#7a4a00',fontSize:12,fontWeight:800}}>⚠ Por resolver en el padrón: {resumen.pendientes}</span>}{resumen.cols.map(e=><span key={e} style={{padding:'6px 10px',borderRadius:999,background:resumen.por[e]?'#eef7e7':'#f3f4f2',color:resumen.por[e]?green:muted,fontSize:12,fontWeight:800}}>{e}: {resumen.por[e]||0}</span>)}</div>
  {resumen.forms.length>1&&<div style={{overflowX:'auto',marginTop:10}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}><thead><tr>{['Formulario','Total',...resumen.cols].map(h=><th key={h} style={{...celda,textAlign:'left',color:green}}>{h}</th>)}</tr></thead><tbody>{resumen.forms.map(f=><tr key={f.nombre}><td style={celda}><b>{f.nombre}</b></td><td style={celda}>{f.total}</td>{resumen.cols.map(e=><td key={e} style={celda}>{f.por[e]||0}</td>)}</tr>)}</tbody></table></div>}
 </div>;
 return <div><div style={{display:'flex',gap:8,marginBottom:12,flexWrap:'wrap'}}><button style={btn(tab==='general')} onClick={()=>setTab('general')}>Solicitudes generales</button><button style={btn(tab==='becas')} onClick={()=>setTab('becas')}>Operación Becas</button><button style={btn(tab==='rezagados')} onClick={()=>setTab('rezagados')}>Rezagados</button><button style={btn(tab==='gastos')} onClick={()=>setTab('gastos')}>Compras / gastos</button><button style={btn(false)} onClick={()=>window.print()}>Imprimir</button></div>{msg&&<div style={{marginBottom:10,padding:10,border:`1px solid ${border}`,borderRadius:9,background:'#f5f7f2',color:green,fontWeight:800,fontSize:13}}>{msg}</div>}{tab==='general'&&editingReq&&<div style={{background:'#fff',border:`1px solid ${border}`,borderRadius:12,padding:14,marginBottom:12}}><h3 style={{margin:'0 0 10px',color:green}}>Editar solicitud</h3><div style={{display:'grid',gap:8}}>{Object.entries(editingReq.respuestas||{}).map(([k,v])=><label key={k} style={{fontSize:12,fontWeight:800}}>{v.etiqueta}<input style={{width:'100%',boxSizing:'border-box',padding:8,border:`1px solid ${border}`,borderRadius:7,marginTop:3}} value={v.valor||''} onChange={e=>setEditingReq(x=>({...x,respuestas:{...x.respuestas,[k]:{...x.respuestas[k],valor:e.target.value}}}))}/></label>)}</div><div style={{display:'flex',gap:8,marginTop:10}}><button style={btn(true)} onClick={saveRequestEdit}>Guardar cambios</button><button style={btn(false)} onClick={()=>setEditingReq(null)}>Cancelar</button></div></div>}{tab==='general'&&<div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:10}}><button style={btn(false)} onClick={()=>setSelected(selected.size===rows.length?new Set():selectAll(rows.map(x=>x.id)))}>{selected.size===rows.length&&rows.length?'Quitar selección':'Seleccionar todos'}</button><button style={btn(false)} disabled={!selectedRows.length} onClick={()=>printRecords('Solicitudes generales',selectedRows,printCols)}>Imprimir seleccionadas ({selectedRows.length})</button><button style={{...btn(false),background:'#b93333',color:'#fff'}} disabled={!selectedRows.length} onClick={removeSelected}>Borrar seleccionadas</button></div>}{tab==='becas'?<BecasModule/>:tab==='gastos'?<GastosModule/>:tab==='rezagados'?<div><h2 style={{color:green,margin:'0 0 4px'}}>Rezagados de Becas</h2><div style={{fontSize:12,color:muted,marginBottom:10}}>Solicitudes de actividades de Becas con estatus No aprobado. Permanecen fuera del padrón.</div><div style={{overflowX:'auto',background:'#fff',border:`1px solid ${border}`,borderRadius:12}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}><thead><tr>{['Trabajador','Actividad','Solicitud','Estatus','Actualizado'].map(h=><th key={h} style={{textAlign:'left',padding:9,borderBottom:`1px solid ${border}`,color:green}}>{h}</th>)}</tr></thead><tbody>{rezagados.map(x=><tr key={x.id}><td style={{padding:8,borderBottom:`1px solid ${border}`}}><b>{x.nombreTrabajador||workerName(x)||'—'}</b></td><td style={{padding:8,borderBottom:`1px solid ${border}`}}>{x.actividadNombre||actividades.find(a=>a.id===x.actividadId)?.nombre||x.actividadId||'—'}</td><td style={{padding:8,borderBottom:`1px solid ${border}`}}>{x.solicitudId||x.id}</td><td style={{padding:8,borderBottom:`1px solid ${border}`}}>No aprobado</td><td style={{padding:8,borderBottom:`1px solid ${border}`}}>{x.actualizadoEn?new Date(x.actualizadoEn).toLocaleString('es-MX'):'—'}</td></tr>)}{rezagados.length===0&&<tr><td colSpan="5" style={{padding:16,color:muted}}>No hay rezagados registrados.</td></tr>}</tbody></table></div></div>:<div>{resumenBlock}<div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap',marginBottom:10}}><div><h2 style={{color:green,margin:'0 0 3px'}}>Solicitudes recibidas desde la portada</h2><div style={{fontSize:12,color:muted}}>Cada registro conserva Programa → Actividad → Artefacto/Formulario → Solicitud.</div></div><select value={filter} onChange={e=>setFilter(e.target.value)} style={{padding:8,border:`1px solid ${border}`,borderRadius:8}}>{['Todos','Solicitud recibida','Solicitud sujeta a revisión','En espera','Aprobado','No aprobado','Otro','Cerrado'].map(x=><option key={x}>{x}</option>)}</select></div><div style={{display:'grid',gap:9}}>{visible.map(x=>{const p=programas.find(z=>z.id===x.programaId),a=actividades.find(z=>z.id===x.actividadId),r=artefactos.find(z=>z.id===x.artefactoId);return <div key={x.id} style={{background:'#fff',border:`1px solid ${border}`,borderRadius:12,padding:14}}><div style={{display:'grid',gridTemplateColumns:'28px 1fr auto',gap:10,alignItems:'start'}}><input type="checkbox" checked={selected.has(x.id)} onChange={()=>setSelected(s=>toggleSelection(s,x.id))}/><div><b>{x.formularioNombre||r?.nombre||'Solicitud'}</b><div style={{fontSize:12,color:muted,marginTop:4}}>{p?.nombre||x.programaId} → {a?.nombre||x.actividadId} → {r?.nombre||x.artefactoId} → <b>{x.id}</b></div><div style={{fontSize:11,color:muted}}>Código: {x.codigoAcceso||'—'} · {x.creadoEn?new Date(x.creadoEn).toLocaleString('es-MX'):''}{x.idParticipante?` · ID padrón: ${x.idParticipante}`:''}</div>{avisoPadron(x)}</div><div style={{display:'flex',gap:6,flexWrap:'wrap',justifyContent:'flex-end'}}><select value={x.estatus||'Solicitud recibida'} onChange={e=>status(x,e.target.value)} style={{padding:7,border:`1px solid ${border}`,borderRadius:8}}>{['Solicitud recibida','Solicitud sujeta a revisión','En espera','Aprobado','No aprobado','Otro','Cerrado'].map(s=><option key={s}>{s}</option>)}</select><button style={btn(false)} onClick={()=>editRequest(x)}>Editar</button><button style={btn(false)} onClick={()=>printRecords(`Solicitud · ${x.id}`,[x],printCols)}>Imprimir</button><button style={{...btn(false),background:'#b93333',color:'#fff'}} onClick={()=>removeRequest(x)}>Borrar</button></div></div><details style={{marginTop:10}}><summary style={{cursor:'pointer',fontWeight:800,color:green}}>Ver información capturada</summary><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:8,marginTop:8}}>{respuestasOrdenadas(x,artefactos).map((v,i)=><div key={i} style={{background:'#f6f8f3',borderRadius:8,padding:8}}><div style={{fontSize:11,color:muted}}>{v.etiqueta}</div><div style={{wordBreak:'break-word'}}>{v.valor||v.archivoNombre||'—'}</div></div>)}</div></details></div>})}{visible.length===0&&<div style={{padding:18,background:'#fff',border:`1px solid ${border}`,borderRadius:12,color:muted}}>No hay solicitudes en este filtro.</div>}</div></div>}</div>
}
