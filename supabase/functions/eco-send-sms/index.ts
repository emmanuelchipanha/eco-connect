import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,'Content-Type':'application/json'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 try{
  const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,url=Deno.env.get('SUPABASE_URL')!;
  const auth=req.headers.get('Authorization')||'';if(auth!==`Bearer ${service}`)return json({error:'Internal dispatch only'},401);
  const apiUrl=Deno.env.get('SMS_API_URL'),token=Deno.env.get('SMS_API_TOKEN'),sender=Deno.env.get('SMS_SENDER_ID')||'ECO CONNECT';
  if(!apiUrl||!token)return json({error:'SMS gateway is not configured'},503);
  const {outbox_id}=await req.json();const db=createClient(url,service);
  const {data:row,error}=await db.from('eco_sms_outbox').select('*').eq('id',outbox_id).single();if(error)throw error;
  // Provider adapter contract: POST JSON {to,from,message,client_reference}; adapt this block to the selected Tanzania SMS provider.
  const response=await fetch(apiUrl,{method:'POST',headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({to:row.phone_number,from:sender,message:row.message_body,client_reference:row.sms_id})});
  const result=await response.text();if(!response.ok)throw new Error(`SMS provider ${response.status}: ${result.slice(0,500)}`);
  return json({ok:true,provider_response:result.slice(0,1000)});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});
