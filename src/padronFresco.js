import {collection,getDocs} from 'firebase/firestore';
import {db} from './firebase';

// Lee el padrón completo en este momento (para no decidir con datos viejos).
export async function cargarPadronFresco(){
  const s=await getDocs(collection(db,'participantesPrima'));
  return s.docs.map(d=>({docId:d.id,...d.data()}));
}
