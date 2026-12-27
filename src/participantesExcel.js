import * as XLSX from 'xlsx';

const norm=v=>String(v??'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');

// ¿El formato de celda es de fecha? (se ignoran los textos entre comillas y los códigos entre corchetes)
function esFormatoFecha(z){
  if(!z||/^general$/i.test(z))return false;
  return /[dmyhs]/i.test(String(z).replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g,''));
}
// Número de serie de Excel -> aaaa-mm-dd
function serialAFecha(n){
  const d=new Date(Date.UTC(1899,11,30)+Math.floor(Number(n))*86400000);
  return d.toISOString().slice(0,10);
}

// Libro de Excel con una columna por cada dato que se pide de los participantes (hoja "Participantes") y una hoja de instrucciones.
export function plantillaParticipantes(campos=[]){
  const wb=XLSX.utils.book_new();
  const ws=XLSX.utils.aoa_to_sheet([campos.map(c=>c.etiqueta)]);
  ws['!cols']=campos.map(c=>({wch:Math.max(18,String(c.etiqueta||'').length+4)}));
  XLSX.utils.book_append_sheet(wb,ws,'Participantes');
  const ayuda=[
    ['Cómo usar esta plantilla'],
    ['1. Llena una fila por participante en la hoja "Participantes". No cambies los nombres de las columnas de la fila 1.'],
    ['2. Puedes cambiar el orden de las columnas o dejar columnas vacías; se reconocen por su nombre.'],
    ['3. Guarda el archivo y cárgalo en NODO con el botón "Cargar Excel".'],
    [],
    ['Columna','Tipo de dato','Obligatorio','Opciones válidas / notas'],
    ...campos.map(c=>[c.etiqueta,c.tipo||'Texto',c.obligatorio?'Sí':'No',String(c.opciones||'').replace(/\n/g,' | ')]),
  ];
  const wa=XLSX.utils.aoa_to_sheet(ayuda);
  wa['!cols']=[{wch:34},{wch:16},{wch:12},{wch:60}];
  XLSX.utils.book_append_sheet(wb,wa,'Instrucciones');
  return wb;
}

// Primera hoja del archivo como matriz de texto. Las fechas salen como aaaa-mm-dd y los números sin formato (350, no "$350.00").
export function matrizDesdeExcel(datos){
  const wb=XLSX.read(datos,{type:'array',cellNF:true});
  const ws=wb.Sheets[wb.SheetNames[0]];
  if(!ws||!ws['!ref'])return [];
  const rg=XLSX.utils.decode_range(ws['!ref']);
  const filas=[];
  for(let R=rg.s.r;R<=rg.e.r;R++){
    const fila=[];
    for(let C=rg.s.c;C<=rg.e.c;C++){
      const cell=ws[XLSX.utils.encode_cell({r:R,c:C})];
      let v='';
      if(cell){
        if(cell.t==='n'&&esFormatoFecha(cell.z)){v=serialAFecha(cell.v);}
        else if(cell.t==='d'&&cell.v instanceof Date){v=cell.v.toISOString().slice(0,10);}
        else v=String(cell.v??'').trim();
      }
      fila.push(v);
    }
    if(fila.some(x=>x!==''))filas.push(fila);
  }
  return filas;
}

// Relaciona las columnas del archivo con los datos de la actividad por su nombre.
// Si la primera fila no reconoce ninguna columna, usa el orden de las columnas de la actividad.
export function columnasDesdeMatriz(matriz=[],campos=[]){
  if(!matriz.length)return {cuerpo:[],idxs:[],hayEncabezado:false,faltan:[]};
  const encab=matriz[0].map(norm);
  const mapa=campos.map(c=>encab.indexOf(norm(c.etiqueta)));
  const hayEncabezado=mapa.some(i=>i>=0);
  const cuerpo=(hayEncabezado?matriz.slice(1):matriz).filter(fila=>fila.some(v=>String(v??'').trim()));
  return {cuerpo,idxs:hayEncabezado?mapa:campos.map((_,i)=>i),hayEncabezado,faltan:hayEncabezado?campos.filter((_,k)=>mapa[k]<0).map(c=>c.etiqueta):[]};
}
