import {agruparSecciones} from './formUtils';

// Devuelve las respuestas de una solicitud en el mismo orden que tiene el formulario.
// (La base de datos entrega las respuestas ordenadas por el código interno de cada pregunta, no por el orden del formulario.)
export function respuestasOrdenadas(x,artefactos=[]){
  const entradas=Object.entries(x?.respuestas||{}).map(([id,v],i)=>({id,v,i}));
  const art=artefactos.find(a=>a.id===(x?.artefactoId||x?.formularioId));
  const pos={};
  if(art)agruparSecciones(art.campos||[]).forEach((c,k)=>{pos[c.id]=k;});
  const rango=e=>pos[e.id]!==undefined?pos[e.id]:(typeof e.v?.orden==='number'?1000+e.v.orden:100000+e.i);
  return entradas.sort((a,b)=>rango(a)-rango(b)).map(e=>e.v);
}
