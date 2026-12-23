import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 if(req.method!=='POST') return json({error:'POST required'},405);
 const secret=Deno.env.get('GOOGLE_FORM_WEBHOOK_SECRET');
 if(!secret || req.headers.get('x-eco-form-secret')!==secret) return json({error:'Unauthorized'},401);
 try {
  const body=await req.json();
  const required=['member_code','group_name','type','amount','date'];
  for(const k of required) if(body[k]===undefined || body[k]==='') return json({error:`Missing ${k}`},400);
  const typeMap:Record<string,string>={DEPOSIT:'DEPOSIT',SHARE:'SHARE',WITHDRAWAL:'WITHDRAWAL',LOAN_DISBURSEMENT:'LOAN_DISBURSEMENT',LOAN_REPAYMENT:'LOAN_REPAYMENT',LOAN_APPLICATION:'LOAN_APPLICATION'};
  const submissionType=typeMap[String(body.type).toUpperCase()]; if(!submissionType) return json({error:'Unsupported transaction type'},400);
  const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const {data:member,error:mErr}=await db.from('eco_members').select('id,group_id,member_code,full_name').eq('member_code',String(body.member_code)).maybeSingle();
  if(mErr) throw mErr; if(!member) return json({error:'Member code not found'},404);
  const {data:group,error:gErr}=await db.from('eco_groups').select('id,group_name').eq('id',member.group_id).maybeSingle();
  if(gErr) throw gErr;
  if(group && String(body.group_name).trim().toLowerCase()!==String(group.group_name).trim().toLowerCase()) return json({error:'Group does not match member record'},409);
  const ref=String(body.submission_ref||`GFORM-${crypto.randomUUID()}`);
  const payload={amount_tzs:Number(body.amount),transaction_date:String(body.date),loan_date:String(body.date),deposit_type:String(body.deposit_type||body.type),loan_circle:String(body.loan_circle||'CYCLE 1'),phone_number:String(body.phone_number||''),consent:body.consent===true,collector_name:String(body.collector_name||''),receipt_url:String(body.receipt_url||''),notes:String(body.notes||''),member_name:member.full_name,member_code:member.member_code};
  if(!Number.isFinite(payload.amount_tzs)||payload.amount_tzs<=0) return json({error:'Amount must be greater than zero'},400);
  const {data,error}=await db.from('eco_pending_submissions').insert({submission_ref:ref,source:'GOOGLE_FORM',submission_type:submissionType,member_id:member.id,group_id:member.group_id,payload,status:'PENDING'}).select('id,submission_ref,status').single();
  if(error) { if(error.code==='23505') return json({ok:true,duplicate:true,submission_ref:ref}); throw error; }
  return json({ok:true,...data});
 } catch(e) { return json({error:e instanceof Error?e.message:String(e)},500); }
});
