import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,'Content-Type':'application/json'}});
const money=(v:number)=>new Intl.NumberFormat('en-US').format(v);
const addSixMonths=(date:string)=>{const [y,m,day]=date.split('-').map(Number);const targetMonth=m-1+6;const targetYear=y+Math.floor(targetMonth/12);const month=targetMonth%12;const lastDay=new Date(Date.UTC(targetYear,month+1,0)).getUTCDate();return new Date(Date.UTC(targetYear,month,Math.min(day,lastDay))).toISOString().slice(0,10)};
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 try{
  const auth=req.headers.get('Authorization');if(!auth)return json({error:'Unauthorized'},401);
  const url=Deno.env.get('SUPABASE_URL')!, service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const userClient=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}}});
  const {data:{user}}=await userClient.auth.getUser();if(!user)return json({error:'Unauthorized'},401);
  const db=createClient(url,service);
  const {data:profile}=await db.from('eco_profiles').select('role,is_active').eq('user_id',user.id).maybeSingle();
  if(!profile?.is_active||!['SYSTEM_ADMIN','PROJECT_MANAGER','WCS_STAFF','COORDINATOR'].includes(profile.role))return json({error:'Not permitted to review submissions'},403);
  const {submission_id,decision,review_note=''}=await req.json();
  if(!submission_id||!['APPROVED','REJECTED'].includes(decision))return json({error:'Invalid request'},400);
  const {data:item,error}=await db.from('eco_pending_submissions').select('*').eq('id',submission_id).eq('status','PENDING').single();
  if(error||!item)return json({error:'Pending submission not found or already reviewed'},404);
  if(decision==='REJECTED'){
   const {error:uErr}=await db.from('eco_pending_submissions').update({status:'REJECTED',reviewed_by:user.id,reviewed_at:new Date().toISOString(),review_note:String(review_note).slice(0,1000)}).eq('id',submission_id).eq('status','PENDING');
   if(uErr)throw uErr;return json({ok:true,status:'REJECTED'});
  }
  const p=item.payload||{};const amount=Number(p.amount_tzs||p.loan_received_tzs||0);if(!item.member_id||!item.group_id||!Number.isFinite(amount)||amount<=0)return json({error:'Submission is missing a valid member, group or amount'},422);
  const {data:member,error:mErr}=await db.from('eco_members').select('id,group_id,full_name,member_code,phone_number').eq('id',item.member_id).single();if(mErr)throw mErr;
  if(member.group_id!==item.group_id)return json({error:'Member/group mismatch'},409);
  const ref=item.submission_ref;const date=String(p.transaction_date||p.loan_date||new Date().toISOString().slice(0,10));
  let smsType='',smsBody='';const phone=String(p.phone_number||member.phone_number||'');
  if(['DEPOSIT','SHARE','WITHDRAWAL'].includes(item.submission_type)){
   const depositType=String(p.deposit_type||item.submission_type);
   const {error:insErr}=await db.from('eco_monthly_transactions').insert({member_id:member.id,group_id:member.group_id,amount_tzs:amount,transaction_id:ref,deposit_type:depositType,transaction_date:date,source:item.source,entered_by:item.submitted_by||user.id});if(insErr)throw insErr;
   smsType=item.submission_type==='WITHDRAWAL'?'WITHDRAWAL_CONFIRMATION':item.submission_type==='SHARE'?'SHARE_CONFIRMATION':'DEPOSIT_CONFIRMATION';
   smsBody=item.submission_type==='WITHDRAWAL'?`ECO CONNECT: Habari ${member.full_name}, tumerekodi utoaji wa TSh ${money(amount)} tarehe ${date}. Rejea ${ref}.`:`ECO CONNECT: Habari ${member.full_name}, tumepokea ${item.submission_type==='SHARE'?'hisa':'amana'} yako ya TSh ${money(amount)} tarehe ${date}. Asante kwa kutumia ECO CONNECT.`;
  } else if(item.submission_type==='LOAN_DISBURSEMENT'){
   const {error:insErr}=await db.from('eco_loan_register').insert({member_id:member.id,group_id:member.group_id,loan_received_tzs:amount,transaction_id:ref,loan_date:date,loan_circle:String(p.loan_circle||'CYCLE 1'),source:item.source,entered_by:item.submitted_by||user.id});if(insErr)throw insErr;
   const due=addSixMonths(date);smsType='LOAN_DISBURSEMENT';smsBody=`ECO CONNECT: Habari ${member.full_name}, umepokea mkopo wa TSh ${money(amount)}. Tafadhali kamilisha marejesho kabla ya ${due} (miezi 6). Rejea ${ref}.`;
  } else return json({error:`Approval processor for ${item.submission_type} is not yet configured. No ledger entry was made.`},422);
  if(phone && p.consent===true){
   const {data:out,error:oErr}=await db.from('eco_sms_outbox').insert({sms_id:`SMS-${crypto.randomUUID()}`,member_id:member.id,group_id:member.group_id,phone_number:phone,sms_type:smsType,reference_id:ref,message_body:smsBody,consent_confirmed:true,created_by:user.id}).select('id').single();
   if(oErr)throw oErr;
   // Dispatch only when a gateway has been configured. Otherwise the message remains queued.
   if(Deno.env.get('SMS_API_URL')&&Deno.env.get('SMS_API_TOKEN')){
    await fetch(`${url}/functions/v1/eco-send-sms`,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${service}`,'apikey':service},body:JSON.stringify({outbox_id:out.id})});
   }
  }
  const {error:uErr}=await db.from('eco_pending_submissions').update({status:'APPROVED',reviewed_by:user.id,reviewed_at:new Date().toISOString(),review_note:String(review_note).slice(0,1000),processed_at:new Date().toISOString()}).eq('id',submission_id).eq('status','PENDING');if(uErr)throw uErr;
  return json({ok:true,status:'APPROVED',sms_queued:Boolean(phone&&p.consent===true)});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});
