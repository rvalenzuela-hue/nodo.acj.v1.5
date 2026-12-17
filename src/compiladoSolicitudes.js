import * as XLSX from 'xlsx';

export const ESTATUS=['Solicitud recibida','Solicitud sujeta a revisión','En espera','Aprobado','No aprobado','Otro','Cerrado'];

export const nombreFormulario=(x,artefactos=[])=>x.formularioNombre||artefactos.find(z=>z.id===x.artefactoId)?.nombre||'Sin formulario';

// Conteo de solicitudes por estatus, en total y por formulario.
export function resumirSolicitudes(rows=[],artefactos=[]){
  const por={},map={};
  rows.forEach(x=>{
    const e=x.estatus||'Solicitud recibida',n=nombreFormulario(x,artefactos);
    por[e]=(por[e]||0)+1;
    const f=map[n]||(map[n]={nombre:n,total:0,por:{}});
    f.total++;f.por[e]=(f.por[e]||0)+1;
  });
  const cols=[...ESTATUS,...Object.keys(por).filter(e=>!ESTATUS.includes(e))];
  return {total:rows.length,por,cols,forms:Object.values(map).sort((a,b)=>b.total-a.total)};
}

const fecha=v=>v?new Date(v).toLocaleString('es-MX'):'';

// Libro de Excel: hoja "Resumen" + una hoja por formulario con todas las respuestas.
export function construirCompilado(rows=[],{programas=[],actividades=[],artefactos=[]}={}){
  const r=resumirSolicitudes(rows,artefactos);
  const wb=XLSX.utils.book_new();
  const head=['Formulario','Total',...r.cols];
  const aoa=[head,...r.forms.map(f=>[f.nombre,f.total,...r.cols.map(e=>f.por[e]||0)]),['TOTAL',r.total,...r.cols.map(e=>r.por[e]||0)]];
  const wsR=XLSX.utils.aoa_to_sheet(aoa);
  wsR['!cols']=head.map((h,i)=>({wch:i===0?40:Math.max(11,String(h).length+2)}));
  XLSX.utils.book_append_sheet(wb,wsR,'Resumen');
  const usados=new Set(['Resumen']);
  r.forms.forEach(f=>{
    const lista=rows.filter(x=>nombreFormulario(x,artefactos)===f.nombre);
    const baseKeys=['Solicitud','Código de seguimiento','Fecha de recepción','Programa','Actividad','Estatus','Última actualización','Actualizado por','ID participante'];
    const preguntas=[];
    lista.forEach(x=>Object.values(x.respuestas||{}).forEach(v=>{const e=v?.etiqueta;if(e&&!preguntas.includes(e))preguntas.push(e);}));
    const col=q=>baseKeys.includes(q)?`${q} (respuesta)`:q;
    const data=lista.map(x=>{
      const fila={'Solicitud':x.id,'Código de seguimiento':x.codigoAcceso||'','Fecha de recepción':fecha(x.creadoEn),'Programa':programas.find(p=>p.id===x.programaId)?.nombre||'','Actividad':actividades.find(a=>a.id===x.actividadId)?.nombre||'','Estatus':x.estatus||'Solicitud recibida','Última actualización':fecha(x.actualizadoEn),'Actualizado por':x.actualizadoPor||'','ID participante':x.idParticipante||''};
      const resp={};
      Object.values(x.respuestas||{}).forEach(v=>{if(v?.etiqueta)resp[v.etiqueta]=String(v.valor||v.archivoNombre||'');});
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
