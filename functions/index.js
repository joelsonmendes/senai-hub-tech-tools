import {initializeApp} from 'firebase-admin/app';
import {getMessaging} from 'firebase-admin/messaging';
import {onDocumentWritten} from 'firebase-functions/v2/firestore';
import {onCall,HttpsError} from 'firebase-functions/v2/https';
initializeApp();
const topic='hub-student-tools';
export const studentPushSubscription=onCall({maxInstances:3},async req=>{const {token,enabled}=req.data||{};if(typeof token!=='string'||token.length<30||token.length>4096||typeof enabled!=='boolean')throw new HttpsError('invalid-argument','Registro inválido.');const result=await (enabled?getMessaging().subscribeToTopic(token,topic):getMessaging().unsubscribeFromTopic(token,topic));if(result.failureCount)throw new HttpsError('failed-precondition','Não foi possível atualizar a inscrição.');return {ok:true}});
export const notifyNewTool=onDocumentWritten({document:'ferramentas/{id}',maxInstances:3},async event=>{const before=event.data?.before.data(),after=event.data?.after.data();if(!after||after.publicado!==true||before?.publicado===true||(after.secao&&after.secao!=='Ferramentas'))return;await getMessaging().send({topic,data:{kind:'new-tool',title:'Nova ferramenta disponível!',body:String(after.nome||'Confira as novidades').slice(0,120)+' — '+String(after.categoria||'SENAI HUB').slice(0,80),tag:'tool-'+event.params.id}})});
