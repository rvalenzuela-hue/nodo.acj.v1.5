import * as XLSX from 'xlsx';
import {buscarEnPadron,POR_RESOLVER,datosPendientesPadron} from './padronMatch';
import {agruparSecciones} from './formUtils';
import {respuestasOrdenadas} from './ordenRespuestas';

export const ESTATUS=['Solicitud recibida','Solicitud sujeta a revisión','En espera','Aprobado','No aprobado','Otro','Cerrado'];

export const nombreFormulario=(x,artefactos=[])=>x.formularioNombre||artefactos.find(z=>z.id===x.artefactoId)?.nombre||'Sin formulario';

// Conteo de solicitudes por estatus, en total y por formulario. `verif` (opcional): {idSolicitud: resultado de buscarEnPadron}.
export function resumirSolicitudes(rows=[],artefactos=[],verif={}){
  const por={},map={};let pendientes=0;
  rows.forEach(x=>{
    const e=x.estatus||'Solicitud recibida',n=nombreFormulario(x,artefactos);
    por[e]=(por[e]||0)+1;
    const f=map[n]||(map[n]={nombre:n,total:0,por:{},pendientes:0});
    f.total++;f.por[e]=(f.por[e]||0)+1;
    if(POR_RESOLVER.includes(verif[x.id]?.estado)){f.pendientes++;pendientes++;}
  });
  const cols=[...ESTATUS,...Object.keys(por).filter(e=>!ESTATUS.includes(e))];
  return {total:rows.length,por,cols,pendientes,forms:Object.values(map).sort((a,b)=>b.total-a.total)};
}

const fecha=v=>v?new Date(v).toLocaleString('es-MX'):'';
const ETIQUETA_PADRON={en_padron:'Sí',no_esta:'No',similar:'Revisar (nombre parecido)',ambiguo:'Revisar (varios registros)',sin_nombre:'No verificable',padron_vacio:'No verificable'};

// Libro de Excel: hoja "Resumen" + una hoja por formulario con todas las respuestas.
export function construirCompilado(rows=[],{programas=[],actividades=[],artefactos=[],padron=[],nombreDe=()=>'',temporadaDe=()=>new Date().getFullYear()}={}){
  const verif={};
  rows.forEach(x=>{verif[x.id]=buscarEnPadron(x,padron,nombreDe(x),temporadaDe(x));});
  const r=resumirSolicitudes(rows,artefactos,verif);
  const wb=XLSX.utils.book_new();
  const head=['Formulario','Total',...r.cols,'Por resolver en el padrón'];
  const aoa=[head,...r.forms.map(f=>[f.nombre,f.total,...r.cols.map(e=>f.por[e]||0),f.pendientes]),['TOTAL',r.total,...r.cols.map(e=>r.por[e]||0),r.pendientes]];
  const wsR=XLSX.utils.aoa_to_sheet(aoa);
  wsR['!cols']=head.map((h,i)=>({wch:i===0?40:Math.max(11,String(h).length+2)}));
  XLSX.utils.book_append_sheet(wb,wsR,'Resumen');
  const usados=new Set(['Resumen']);
  r.forms.forEach(f=>{
    const lista=rows.filter(x=>nombreFormulario(x,artefactos)===f.nombre);
    const baseKeys=['Solicitud','Código de seguimiento','Fecha de recepción','Programa','Actividad','Estatus','ID participante','En el padrón','Información pendiente del socio','Última actualización','Actualizado por'];
    const art=artefactos.find(a=>lista.some(x=>(x.artefactoId||x.formularioId)===a.id));
    const preguntas=art?[...new Set(agruparSecciones(art.campos||[]).map(c=>c.etiqueta).filter(Boolean))]:[];
    lista.forEach(x=>respuestasOrdenadas(x,artefactos).forEach(v=>{const e=v?.etiqueta;if(e&&!preguntas.includes(e))preguntas.push(e);}));
    const col=q=>baseKeys.includes(q)?`${q} (respuesta)`:q;
    const data=lista.map(x=>{
      const v=verif[x.id]||{};
      const fila={'Solicitud':x.id,'Código de seguimiento':x.codigoAcceso||'','Fecha de recepción':fecha(x.creadoEn),'Programa':programas.find(p=>p.id===x.programaId)?.nombre||'','Actividad':actividades.find(a=>a.id===x.actividadId)?.nombre||'','Estatus':x.estatus||'Solicitud recibida','ID participante':x.idParticipante||v.persona?.idParticipante||'','En el padrón':ETIQUETA_PADRON[v.estado]||'','Información pendiente del socio':v.persona?datosPendientesPadron(v.persona).join(' · '):'','Última actualización':fecha(x.actualizadoEn),'Actualizado por':x.actualizadoPor||''};
      const resp={};
      Object.values(x.respuestas||{}).forEach(q=>{if(q?.etiqueta)resp[q.etiqueta]=String(q.valor||q.archivoNombre||'');});
      preguntas.forEach(q=>{fila[col(q)]=resp[q]??'';});
      return fila;
    });
    const ws=XLSX.utils.json_to_sheet(data,{header:[...baseKeys,...preguntas.map(col)]});
    ws['!cols']=[...baseKeys.map(()=>({wch:20})),...preguntas.map(()=>({wch:26}))];
    if(ws['!ref'])ws['!autofilter']={ref:ws['!ref']};
    let nombre=`Solicitudes ${f.nombre}`.replace(/[\\/?*[\]:]/g,'').slice(0,31).trim()||'Solicitudes';
    let n=2,base=nombre;
    while(usados.has(nombre)){const suf=` ${n++}`;nombre=base.slice(0,31-suf.length)+suf;}
    usados.add(nombre);
    XLSX.utils.book_append_sheet(wb,ws,nombre);
  });
  return wb;
}
