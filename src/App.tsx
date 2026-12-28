import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import './App.css';
import { supabase } from './supabase';
import { readExcelWorkbook, excelDate, excelNumber, type ExcelSheet } from './excelImport';

type Page = 'dashboard'|'members'|'transactions'|'loans'|'reports'|'bank'|'bank-transactions'|'groups'|'applications'|'sms'|'ai-analyst'|'settings';
type Row = Record<string, any>;
type Profile = { user_id:string; display_name:string; role:string; is_active:boolean; member_id:string|null; avatar_path?:string|null };
const NAV: {id:Page; icon:string; sw:string; en:string}[] = [
 {id:'dashboard',icon:'▦',sw:'Muhtasari',en:'Dashboard'},
 {id:'members',icon:'♙',sw:'Wanachama',en:'Members'},
 {id:'transactions',icon:'⇄',sw:'Amana',en:'Deposits'},
 {id:'loans',icon:'▤',sw:'Mikopo',en:'Loans'},
 {id:'reports',icon:'▥',sw:'Ripoti',en:'Reports'},
 {id:'bank',icon:'▧',sw:'Usajili wa benki',en:'Bank registration'},
 {id:'bank-transactions',icon:'⇄',sw:'Miamala ya benki',en:'Bank transactions'},
 {id:'groups',icon:'⌂',sw:'Vikundi','en':'Groups'},
 {id:'applications',icon:'▣',sw:'Maombi ya mikopo',en:'Loan applications'},
 {id:'sms',icon:'✉',sw:'SMS',en:'SMS'},
 {id:'ai-analyst',icon:'✧',sw:'Mchambuzi wa Data wa AI',en:'AI VSLA Data Analyst'},
 {id:'settings',icon:'⚙',sw:'Usimamizi',en:'Administration'}
];
const STAGES = ['WCS_STAFF','COORDINATOR','GROUP_CHAIRPERSON','GROUP_SECRETARY','GROUP_TREASURER','BANK_REPRESENTATIVE'];
const STAGE_LABEL:Record<string,string>={WCS_STAFF:'WCS Staff',COORDINATOR:'Coordinator',GROUP_CHAIRPERSON:'Group Leader 1',GROUP_SECRETARY:'Group Leader 2',GROUP_TREASURER:'Group Leader 3',BANK_REPRESENTATIVE:'Bank Representative'};
const money=(v:any)=>new Intl.NumberFormat('en-US').format(Number(v||0));
const dateToday=()=>new Date().toISOString().slice(0,10);
const getSheetPreview=(sheets:ExcelSheet[],name:string)=>sheets.find(x=>x.name.trim().toLowerCase()===name.trim().toLowerCase())?.rows||[];
const csv=(rows:Row[],filename:string)=>{if(!rows.length)return;const keys=Object.keys(rows[0]);const esc=(v:any)=>`"${String(v??'').replace(/"/g,'""')}"`;const body=[keys.map(esc).join(','),...rows.map(r=>keys.map(k=>esc(r[k])).join(','))].join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8;'}));a.download=filename;a.click();URL.revokeObjectURL(a.href);};

export default function App(){
 const [lang,setLang]=useState<'sw'|'en'>(()=>{try{return localStorage.getItem('eco-connect-language')==='en'?'en':'sw';}catch{return 'sw';}}); const [session,setSession]=useState<any>(null); const [profile,setProfile]=useState<Profile|null>(null);
 const [avatarUrl,setAvatarUrl]=useState(''); const [logoUrl,setLogoUrl]=useState(''); const [logoPath,setLogoPath]=useState('');
 const [page,setPage]=useState<Page>('dashboard'); const [busy,setBusy]=useState(false); const [msg,setMsg]=useState('');
 const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [showPw,setShowPw]=useState(false);
 const [authMode,setAuthMode]=useState<'login'|'register'|'verify'|'set-password'|'pending'>('login');
 const [signup,setSignup]=useState({display_name:'',phone_number:'',requested_position:'Group Leader',requested_group:'',applicant_notes:''});
 const [signupRequests,setSignupRequests]=useState<Row[]>([]);
 const [reviewRole,setReviewRole]=useState('GROUP_LEADER'); const [reviewGroupId,setReviewGroupId]=useState(''); const [reviewCanEdit,setReviewCanEdit]=useState(false);
 const [groups,setGroups]=useState<Row[]>([]); const [members,setMembers]=useState<Row[]>([]); const [userRows,setUserRows]=useState<Row[]>([]); const [groupAccess,setGroupAccess]=useState<Row[]>([]); const [transactions,setTransactions]=useState<Row[]>([]); const [loans,setLoans]=useState<Row[]>([]);
 const [applications,setApplications]=useState<Row[]>([]); const [approvals,setApprovals]=useState<Row[]>([]); const [smsRows,setSmsRows]=useState<Row[]>([]); const [bankAccounts,setBankAccounts]=useState<Row[]>([]); const [bankRows,setBankRows]=useState<Row[]>([]); const [master,setMaster]=useState<Row[]>([]);
 const [search,setSearch]=useState(''); const [groupFilter,setGroupFilter]=useState('ALL'); const [fromDate,setFromDate]=useState(''); const [toDate,setToDate]=useState(''); const [reportType,setReportType]=useState<'overview'|'members'|'deposits'|'loans'|'bank'>('overview');
 const [memberForm,setMemberForm]=useState({full_name:'',gender:'F',education_level:'',primary_livelihood:'',village:'',group_id:'',opening_initial_savings_tzs:'0',opening_total_savings_tzs:'0'});
 const [groupForm,setGroupForm]=useState({group_name:'',shehia:'',village:''});
 const [txForm,setTxForm]=useState({member_id:'',amount_tzs:'',deposit_type:'CASH DEPOSIT',transaction_date:'',phone_number:'',consent:false});
 const [loanForm,setLoanForm]=useState({member_id:'',loan_received_tzs:'',loan_date:'',loan_circle:'',phone_number:'',consent:false});
 const [appForm,setAppForm]=useState({member_id:'',requested_amount_tzs:'',witness1_name:'',witness1_phone:'',witness2_name:'',witness2_phone:''});
 const [appFile,setAppFile]=useState<File|null>(null); const [planFile,setPlanFile]=useState<File|null>(null);
 const [smsForm,setSmsForm]=useState({group_id:'',member_id:'',phone_number:'',sms_type:'GENERAL',message_body:'',scheduled_at:'',consent:false});
 const [bankForm,setBankForm]=useState({group_id:'',bank_name:'',branch:'',account_holder:'',account_number:''});
 const [bankTxForm,setBankTxForm]=useState({bank_account_id:'',transaction_date:'',transaction_type:'CREDIT',amount_tzs:'',reference:'',description:''});
 const [editGroup,setEditGroup]=useState<string|null>(null); const [editMember,setEditMember]=useState<string|null>(null);
 const [showGroupForm,setShowGroupForm]=useState(false); const [showMemberForm,setShowMemberForm]=useState(false); const [showApplicationForm,setShowApplicationForm]=useState(false);
 const [selectedGroup,setSelectedGroup]=useState<Row|null>(null); const [selectedMember,setSelectedMember]=useState<Row|null>(null);
 const [groupBankForm,setGroupBankForm]=useState({bank_name:'',branch:'',account_holder:'',account_number:''});
 const [showUserForm,setShowUserForm]=useState(false); const [userForm,setUserForm]=useState({display_name:'',email:'',phone_number:'',role:'GROUP_LEADER',job_title:'',member_id:'',group_ids:[] as string[]});
 const [profileName,setProfileName]=useState(''); const [profilePhone,setProfilePhone]=useState(''); const [newUserPhoto,setNewUserPhoto]=useState<File|null>(null);
 const [aiQuestion,setAiQuestion]=useState(''); const [aiAnswer,setAiAnswer]=useState(''); const [aiBusy,setAiBusy]=useState(false); const [aiError,setAiError]=useState(''); const [aiWorkbookName,setAiWorkbookName]=useState(''); const [aiWorkbookContext,setAiWorkbookContext]=useState<any>(null); const [aiHistory,setAiHistory]=useState<{question:string;answer:string}[]>([]);
 const [excelFileName,setExcelFileName]=useState(''); const [excelSheets,setExcelSheets]=useState<ExcelSheet[]>([]); const [excelError,setExcelError]=useState(''); const [excelImporting,setExcelImporting]=useState(false); const [excelResult,setExcelResult]=useState('');
 const t=useCallback((sw:string,en:string)=>lang==='sw'?sw:en,[lang]);
 useEffect(()=>{try{localStorage.setItem('eco-connect-language',lang);}catch{}},[lang]);
 const excelLabel=useCallback((label:string)=>{if(lang==='en')return label;const labels:Record<string,string>={'Users':'Wanachama','Deposits':'Amana','Loans':'Mikopo','Reports':'Ripoti','Bank Accounts':'Akaunti za benki','Bank Transactions':'Miamala ya benki','Old Member ID':'Namba ya zamani ya mwanachama','Member ID (new)':'Namba mpya ya mwanachama','Member ID':'Namba ya mwanachama','Full Name':'Jina kamili','Group Name':'Jina la kikundi','Gender':'Jinsia','Amount Deposited':'Kiasi kilichowekwa','Amount Loaned':'Kiasi cha mkopo','Balance':'Salio','Deposit ID':'Namba ya amana','Deposit Amount':'Kiasi cha amana','Deposit Type':'Aina ya amana','Loan ID':'Namba ya mkopo','Loan Received':'Mkopo uliopokelewa','Date':'Tarehe','Bank Name':'Jina la benki','Account Number':'Namba ya akaunti','Amount (TZS)':'Kiasi (TZS)','Reason for Loan':'Sababu ya mkopo','data rows':'mistari ya data','ACTIVE':'HAI','INACTIVE':'SI HAI','EXITED':'AMEONDOKA'};return labels[label]||label;},[lang]);
 const role=profile?.role||'UNASSIGNED'; const isAdmin=role==='SYSTEM_ADMIN'; const isManager=['SYSTEM_ADMIN','PROJECT_MANAGER','WCS_STAFF'].includes(role); const hasPermission=(permission:string)=>isAdmin||isManager||groupAccess.some(access=>access[permission]===true);

 const loadAll = useCallback(async () => {
  if (!session?.user?.id) return;

  setBusy(true);
  setMsg('');

  try {
    const results = await Promise.all([
      supabase.from('eco_profiles').select('*')
        .eq('user_id', session.user.id).maybeSingle(),

      supabase.from('eco_groups').select('*').order('group_name'),

      supabase.from('eco_members').select('*')
        .order('full_name').limit(2000),

      supabase.from('eco_monthly_transactions').select('*')
        .order('transaction_date', { ascending: false }).limit(3000),

      supabase.from('eco_loan_register').select('*')
        .order('loan_date', { ascending: false }).limit(2000),

      supabase.from('eco_loan_applications').select('*')
        .order('created_at', { ascending: false }).limit(1000),

      supabase.from('eco_loan_approvals').select('*').order('created_at'),

      supabase.from('eco_sms_outbox').select('*')
        .order('created_at', { ascending: false }).limit(1000),

      supabase.from('eco_bank_accounts').select('*').order('created_at'),

      supabase.from('eco_bank_transactions').select('*')
        .order('transaction_date', { ascending: false }).limit(2000),

      supabase.from('eco_master_data_current').select('*').limit(3000)
    ]);

    const [p, g, m, tx, l, a, ap, sms, ba, bt, ma] = results;

    if (p.error) {
      setProfile(null);
      setMsg(t('Imeshindikana kusoma wasifu: ', 'Could not load profile: ') + p.error.message);
    } else if (!p.data) {
      setProfile(null);
      setMsg(t('Wasifu wa akaunti hii haupatikani.', 'This account profile was not found.'));
    } else {
      setProfile(p.data as Profile);
      setProfileName(p.data.display_name||'');
      setProfilePhone(String(p.data.phone_number||''));

      if (p.data && !p.data.is_active) {
        setMsg(t('Akaunti hii imesitishwa.', 'This account is inactive.'));
      }
    }

    const errors = [g, m, tx, l, a, ap, sms, ba, bt, ma]
  .filter(result => result != null && result.error);

    if (errors.length) {
      setMsg('Data error: ' + String(errors[0].error));
    }

    setGroups(g.data || []);
    setMembers(m.data || []);

    const ga = await supabase
      .from('eco_user_group_access')
      .select('*')
      .eq('user_id', session.user.id);

    setGroupAccess(ga.data || []);

    if (p.data?.role === 'SYSTEM_ADMIN') {
      const ur = await supabase
        .from('eco_profiles')
        .select('*')
        .order('display_name');

      setUserRows(ur.data || []);
      const sr = await supabase.from('eco_signup_requests').select('*').eq('status','PENDING').order('created_at',{ascending:false});
      if (sr.error) throw sr.error;
      setSignupRequests(sr.data || []);
    }

    setTransactions(tx.data || []);
    setLoans(l.data || []);
    setApplications(a.data || []);
    setApprovals(ap.data || []);
    setSmsRows(sms.data || []);
    setBankAccounts(ba.data || []);
    setBankRows(bt.data || []);
    setMaster(ma.data || []);

  } catch (error: any) {
    setMsg(error?.message || 'Imeshindikana kupakia taarifa.');
  } finally {
    setBusy(false);
  }
}, [t, session?.user?.id]);

useEffect(() => {
  supabase.auth.getSession().then(({ data }) => setSession(data.session));

  const {
    data: { subscription }
  } = supabase.auth.onAuthStateChange((event, s) => {
    setSession(s);
    if (event === 'SIGNED_IN' && s && sessionStorage.getItem('eco-signup-pending') === '1') {
      // Defer Supabase calls outside the auth callback to avoid auth-lock deadlocks.
      setAuthMode('set-password');
      setMsg('Inathibitisha taarifa za akaunti...');
      window.setTimeout(() => {
        void (async () => {
          try {
            const saved = JSON.parse(sessionStorage.getItem('eco-signup-details') || '{}');
            if (saved.email) setEmail(saved.email);
            if (saved.signup) setSignup(saved.signup);
            const signupStartedAt = Number(sessionStorage.getItem('eco-signup-started-at') || 0);
            const accountCreatedAt = Date.parse(s.user.created_at || '');
            const isNewAccount = signupStartedAt > 0
              && Number.isFinite(accountCreatedAt)
              && accountCreatedAt >= signupStartedAt - 120000;

            if (!isNewAccount) {
              await supabase.auth.signOut();
              sessionStorage.removeItem('eco-signup-pending');
              sessionStorage.removeItem('eco-signup-details');
              sessionStorage.removeItem('eco-signup-started-at');
              setSession(null);
              setPassword('');
              setAuthMode('login');
              setMsg(t('Email hii tayari ina akaunti ya ECO CONNECT. Tafadhali ingia kwa kutumia nywila yako.','This email already has an ECO CONNECT account. Please sign in using your password.'));
              return;
            }
            setMsg('Email imethibitishwa. Tengeneza nywila yako.');
          } catch {
            setAuthMode('login');
            setMsg('Imeshindikana kuthibitisha taarifa za usajili. Tafadhali jaribu tena.');
          }
        })();
      }, 0);
    }
  });

  return () => subscription.unsubscribe();
}, []);

 useEffect(()=>{if(session)void loadAll();else{setProfile(null);}},[session,loadAll]);
 // Keep the dashboard and open pages in sync when another authorised user records data.
 useEffect(()=>{
  if(!session?.user?.id)return;
  const channel=supabase.channel(`eco-connect-live-${session.user.id}`)
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_groups'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_members'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_monthly_transactions'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_loan_register'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_loan_applications'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_loan_approvals'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_sms_outbox'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_bank_accounts'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_bank_transactions'},()=>{void loadAll();})
   .on('postgres_changes',{event:'*',schema:'public',table:'eco_signup_requests'},()=>{void loadAll();})
   .subscribe();
  return ()=>{void supabase.removeChannel(channel);};
 },[session?.user?.id,loadAll]);
 const groupName=(id:string)=>groups.find(g=>g.id===id)?.group_name||'—';
 const member=(id:string)=>members.find(m=>m.id===id);
 const groupScopedRoles=['GROUP_LEADER','GROUP_TREASURER','GROUP_SECRETARY','BANK_REPRESENTATIVE'];
 const accessibleGroups=useMemo(()=>{if(isManager||['WCS_STAFF','COORDINATOR'].includes(role))return groups;if(groupScopedRoles.includes(role)){const ids=new Set(groupAccess.map(a=>a.group_id));return groups.filter(g=>ids.has(g.id));}return groups;},[groups,isManager,role,groupAccess]);
 const visibleMembers=useMemo(()=>{if(profile?.role==='MEMBER')return members.filter(m=>m.id===profile.member_id);if(groupScopedRoles.includes(role)){const ids=new Set(groupAccess.map(a=>a.group_id));return members.filter(m=>ids.has(m.group_id));}return members;},[members,profile,role,groupAccess]);
 const filteredMembers=useMemo(()=>visibleMembers.filter(m=>m.registration_status==='ACTIVE'&&(groupFilter==='ALL'||m.group_id===groupFilter)&&(!search||`${m.member_code} ${m.full_name} ${m.village}`.toLowerCase().includes(search.toLowerCase()))),[visibleMembers,groupFilter,search]);
 const totalSavings=master.reduce((s,r)=>s+Number(r.total_savings_current||0),0); const totalLoans=master.reduce((s,r)=>s+Number(r.total_loan_received_current||0),0); const totalPaid=master.reduce((s,r)=>s+Number(r.total_loan_paid_workbook_compatible||0),0); const outstanding=master.filter(r=>r.loan_status_current==='Outstanding').length;
 const activeMembers=members.filter(m=>m.registration_status==='ACTIVE').length;
 const groupStats=useMemo<Row[]>(()=>groups.map(g=>{const ms=master.filter(m=>m.group_id===g.id);return {...g,count:members.filter(m=>m.group_id===g.id&&m.registration_status==='ACTIVE').length,women:members.filter(m=>m.group_id===g.id&&m.gender==='F'&&m.registration_status==='ACTIVE').length,men:members.filter(m=>m.group_id===g.id&&m.gender==='M'&&m.registration_status==='ACTIVE').length,savings:ms.reduce((s,m)=>s+Number(m.total_savings_current||0),0),loans:ms.reduce((s,m)=>s+Number(m.total_loan_received_current||0),0),paid:ms.reduce((s,m)=>s+Number(m.total_loan_paid_workbook_compatible||0),0),balance:ms.reduce((s,m)=>s+Number(m.balance_current||0),0)} as Row;}),[groups,master,members]);
 const womenCount=members.filter(m=>m.registration_status==='ACTIVE'&&m.gender==='F').length;
 const menCount=members.filter(m=>m.registration_status==='ACTIVE'&&m.gender==='M').length;
 const genderTotal=womenCount+menCount;
 const maxGroupSavings=Math.max(1,...groupStats.map(g=>Number(g.savings||0)));
 const monthlyDashboard=useMemo(()=>{
  const totals=new Map<string,{deposits:number;loans:number}>();
  transactions.forEach(r=>{const key=String(r.transaction_date||'').slice(0,7);if(!/^\d{4}-\d{2}$/.test(key))return;const v=totals.get(key)||{deposits:0,loans:0};v.deposits+=Number(r.amount_tzs||0);totals.set(key,v);});
  loans.forEach(r=>{const key=String(r.loan_date||'').slice(0,7);if(!/^\d{4}-\d{2}$/.test(key))return;const v=totals.get(key)||{deposits:0,loans:0};v.loans+=Number(r.loan_received_tzs||0);totals.set(key,v);});
  return [...totals.entries()].sort(([a],[b])=>a.localeCompare(b)).slice(-8).map(([month,v])=>({month,...v}));
 },[transactions,loans]);
 const monthlyDashboardMax=Math.max(1,...monthlyDashboard.flatMap(x=>[x.deposits,x.loans]));
 const inDateRange=(value:any)=>{const d=String(value||'').slice(0,10);return (!fromDate||d>=fromDate)&&(!toDate||d<=toDate);};
 const reportGroups=accessibleGroups.filter(g=>groupFilter==='ALL'||g.id===groupFilter);
 const reportGroupIds=new Set(reportGroups.map(g=>g.id));
 const reportMaster=master.filter(r=>reportGroupIds.has(r.group_id));
 const reportTransactions=transactions.filter(r=>reportGroupIds.has(r.group_id)&&inDateRange(r.transaction_date));
 const reportLoans=loans.filter(r=>reportGroupIds.has(r.group_id)&&inDateRange(r.loan_date));
 const reportMembers=visibleMembers.filter(r=>reportGroupIds.has(r.group_id)&&r.registration_status==='ACTIVE');
 const reportBankRows=bankRows.filter(r=>{const a=bankAccounts.find(x=>x.id===r.bank_account_id);return !!a&&reportGroupIds.has(a.group_id)&&inDateRange(r.transaction_date);});
 const reportSavings=reportMaster.reduce((a,r)=>a+Number(r.total_savings_current||0),0);
 const reportLoanTotal=reportMaster.reduce((a,r)=>a+Number(r.total_loan_received_current||0),0);
 const reportPaid=reportMaster.reduce((a,r)=>a+Number(r.total_loan_paid_workbook_compatible||0),0);
 const reportOutstanding=reportMaster.filter(r=>r.loan_status_current==='Outstanding').length;
 const reportDepositTotal=reportTransactions.reduce((a,r)=>a+Number(r.amount_tzs||0),0);
 const reportLoanPeriodTotal=reportLoans.reduce((a,r)=>a+Number(r.loan_received_tzs||0),0);
 const reportGroupStats=groupStats.filter(g=>reportGroupIds.has(g.id)).sort((a,b)=>Number(b.savings||0)-Number(a.savings||0));
 const reportMonthlyMap:Record<string,{deposits:number;loans:number}>={};
 reportTransactions.forEach(r=>{const m=String(r.transaction_date||'').slice(0,7);if(/^\d{4}-\d{2}$/.test(m)){reportMonthlyMap[m]??={deposits:0,loans:0};reportMonthlyMap[m].deposits+=Number(r.amount_tzs||0);}});
 reportLoans.forEach(r=>{const m=String(r.loan_date||'').slice(0,7);if(/^\d{4}-\d{2}$/.test(m)){reportMonthlyMap[m]??={deposits:0,loans:0};reportMonthlyMap[m].loans+=Number(r.loan_received_tzs||0);}});
 const reportMonthlyRows=Object.entries(reportMonthlyMap).sort(([a],[b])=>a.localeCompare(b)).slice(-12);
 const reportMonthlyMax=Math.max(1,...reportMonthlyRows.flatMap(([,v])=>[v.deposits,v.loans]));
 const uploadedWorkbookStats=useMemo(()=>{
  if(!excelSheets.length)return null;
  const usersRows=getSheetPreview(excelSheets,'Users');
  const depositRows=getSheetPreview(excelSheets,'Deposits');
  const loanRows=getSheetPreview(excelSheets,'Loans');
  const activeRows=usersRows.filter(r=>String(r['Member ID']||'').trim()&&String(r['Full Name']||'').trim());
  const byGroup=new Map<string,{name:string;members:number;women:number;men:number;savings:number;loans:number;balance:number}>();
  activeRows.forEach(r=>{const name=String(r['Group Name']||'Unassigned').trim()||'Unassigned';const item=byGroup.get(name)||{name,members:0,women:0,men:0,savings:0,loans:0,balance:0};item.members++;const gender=String(r.Gender||'').trim().toUpperCase();if(gender==='F')item.women++;if(gender==='M')item.men++;item.savings+=excelNumber(r['Amount Deposited']);item.loans+=excelNumber(r['Amount Loaned']);item.balance+=excelNumber(r.Balance);byGroup.set(name,item);});
  return {file:excelFileName,memberCount:activeRows.length,groupCount:byGroup.size,women:activeRows.filter(r=>String(r.Gender||'').trim().toUpperCase()==='F').length,men:activeRows.filter(r=>String(r.Gender||'').trim().toUpperCase()==='M').length,savings:activeRows.reduce((a,r)=>a+excelNumber(r['Amount Deposited']),0),loans:activeRows.reduce((a,r)=>a+excelNumber(r['Amount Loaned']),0),balance:activeRows.reduce((a,r)=>a+excelNumber(r.Balance),0),depositRows:depositRows.length,depositTotal:depositRows.reduce((a,r)=>a+excelNumber(r['Deposit Amount']),0),loanRows:loanRows.length,loanTotal:loanRows.reduce((a,r)=>a+excelNumber(r['Loan Received']),0),groups:[...byGroup.values()].sort((a,b)=>b.savings-a.savings)};
 },[excelSheets,excelFileName]);
 const chosenMember=member(txForm.member_id); const loanMember=member(loanForm.member_id);
 const canActOnStage=(app:Row,stage:string)=>{const idx=STAGES.indexOf(stage);const previous=idx===0?'APPROVED':approvals.find(x=>x.application_id===app.id&&x.approval_stage===STAGES[idx-1])?.decision;const roleAllowed=isAdmin||(stage==='WCS_STAFF'&&role==='WCS_STAFF')||(stage==='COORDINATOR'&&role==='COORDINATOR')||(stage==='GROUP_CHAIRPERSON'&&role==='GROUP_LEADER')||(stage==='GROUP_SECRETARY'&&role==='GROUP_SECRETARY')||(stage==='GROUP_TREASURER'&&role==='GROUP_TREASURER')||(stage==='BANK_REPRESENTATIVE'&&role==='BANK_REPRESENTATIVE');return roleAllowed&&previous==='APPROVED'&&!approvals.some(x=>x.application_id===app.id&&x.approval_stage===stage&&x.decision!=='PENDING');};
 function accountErrorMessage(message:string){
  const value=String(message||'').trim();
  const normalized=value.toLowerCase();
  if(value==='EMAIL_ALREADY_EXISTS'||/already registered|already exists|user already|email.*(taken|exists)|duplicate key/.test(normalized)){
   return t('Akaunti yenye barua pepe hii tayari ipo. Tumia email nyingine au wasiliana na msimamizi.','An account with this email already exists. Use another email or contact the administrator.');
  }
  if(/invalid.*email|email.*invalid/.test(normalized))return t('Barua pepe si sahihi. Hakiki kisha ujaribu tena.','The email address is invalid. Check it and try again.');
  if(/email.*(rate|limit)|too many requests/.test(normalized))return t('Mialiko mingi imetumwa kwa muda mfupi. Subiri kidogo kisha ujaribu tena.','Too many invitations were sent recently. Wait a moment and try again.');
  return value||t('Imeshindikana kutengeneza akaunti. Jaribu tena.','Could not create the account. Please try again.');
 }
 async function login(e:FormEvent){e.preventDefault();setBusy(true);setMsg('');const {error}=await supabase.auth.signInWithPassword({email,password});if(error)setMsg(error.message);setBusy(false);}
 async function sendSignupMagicLink(){
  const normalizedEmail=email.trim().toLowerCase();
  if(!normalizedEmail)throw new Error(t('Weka barua pepe yako.','Enter your email address.'));
  sessionStorage.setItem('eco-signup-pending','1');
  sessionStorage.setItem('eco-signup-details',JSON.stringify({email:normalizedEmail,signup}));

  // Use Supabase signUp rather than signInWithOtp. Supabase deliberately
  // returns an obfuscated response for an existing confirmed email, so the
  // app can avoid sending a sign-in link to an existing account.
  // A temporary password is replaced by the applicant after email confirmation.
  const temporaryPassword = Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map(value => value.toString(16).padStart(2,'0')).join('');
  const {data,error}=await supabase.auth.signUp({
   email:normalizedEmail,
   password:temporaryPassword,
   options:{
    emailRedirectTo:window.location.origin+'/?signup=1',
    data:{
     display_name:signup.display_name.trim(),
     signup_phone_number:signup.phone_number.trim(),
     signup_requested_position:signup.requested_position,
     signup_requested_group:signup.requested_group.trim(),
     signup_applicant_notes:signup.applicant_notes.trim()
    }
   }
  });
  if(error){
   const authErrorMessage = String(error.message || error);
   if(/user already exists|user exists|already registered|email already exists/i.test(authErrorMessage)){
    throw new Error(t('Akaunti tayari ipo. Tafadhali rudi kwenye ukurasa wa kuingia.','User already exists. Please return to the login page.'));
   }
   throw error;
  }

  // Existing confirmed accounts are intentionally obfuscated by Supabase.
  // A newly created account is returned with a user id and confirmation_at empty.
  const createdAt = data.user?.created_at ? Date.parse(data.user.created_at) : NaN;
  const startedAt = Number(sessionStorage.getItem('eco-signup-started-at')||0);
  // Supabase returns an obfuscated user with an empty identities array for
  // an existing confirmed email. A genuinely new email signup has an email identity.
  const hasEmailIdentity = Array.isArray(data.user?.identities)
    && data.user.identities.some((identity:any) => identity.provider === 'email');
  const appearsNew = !!data.user?.id && hasEmailIdentity
    && Number.isFinite(createdAt) && createdAt >= startedAt - 120000;
  if(!appearsNew){
   sessionStorage.removeItem('eco-signup-pending');
   sessionStorage.removeItem('eco-signup-details');
   sessionStorage.removeItem('eco-signup-started-at');
   throw new Error(t('Akaunti tayari ipo. Tafadhali rudi kwenye ukurasa wa kuingia.','User already exists. Please return to the login page.'));
  }
 }
 async function startSignup(e:FormEvent){
  e.preventDefault(); setBusy(true); setMsg('');
  try{
   if(!signup.display_name.trim()||!signup.requested_position.trim())throw new Error(t('Jaza jina na nafasi unayoomba.','Enter your name and requested position.'));
   sessionStorage.setItem('eco-signup-started-at',String(Date.now()));
   await sendSignupMagicLink();
   setAuthMode('verify');
   setMsg(t('Tumetuma kiungo cha uthibitisho kwenye email yako. Fungua email hiyo na ubofye kiungo ili kuendelea.','A verification link has been sent. Open that email and click the link to continue.'));
  }catch(e:any){
   sessionStorage.removeItem('eco-signup-pending');
   sessionStorage.removeItem('eco-signup-details');
   sessionStorage.removeItem('eco-signup-started-at');
   setMsg(e.message||String(e));
  }finally{setBusy(false);}
 }
 async function resendSignupMagicLink(){
  setBusy(true);setMsg('');
  try{
   await sendSignupMagicLink();
   setMsg(t('Kiungo kipya kimetumwa kwenye email yako.','A new verification link has been sent to your email.'));
  }catch(e:any){setMsg(e.message||String(e));}finally{setBusy(false);}
 }
 async function finishSignup(e:FormEvent){
  e.preventDefault();setBusy(true);setMsg('');
  try{
   if(password.length<8)throw new Error(t('Nywila iwe na angalau herufi 8.','Password must be at least 8 characters.'));
   const {data:authData,error:passwordError}=await supabase.auth.updateUser({password});
   if(passwordError)throw passwordError;
   const user=authData.user||session?.user;
   if(!user)throw new Error(t('Session haijapatikana. Anza tena.','Session unavailable. Please start again.'));
   const {error}=await supabase.from('eco_signup_requests').insert({
    user_id:user.id,email:email.trim().toLowerCase(),display_name:signup.display_name.trim(),
    phone_number:signup.phone_number.trim()||null,requested_position:signup.requested_position,
    requested_group:signup.requested_group.trim()||null,applicant_notes:signup.applicant_notes.trim()||null
   });
   if(error)throw error;
   await supabase.auth.signOut();
   sessionStorage.removeItem('eco-signup-pending');
   sessionStorage.removeItem('eco-signup-details');
   sessionStorage.removeItem('eco-signup-started-at');
   setSession(null);setAuthMode('pending');setPassword('');
   setMsg(t('Ombi lako limetumwa kwa Admin. Subiri uhakiki na idhini.','Your application has been submitted to the administrator. Please wait for review and approval.'));
  }catch(e:any){setMsg(e.message||String(e));}finally{setBusy(false);}
 }
 async function logout(){await supabase.auth.signOut();setPage('dashboard');}
 async function saveProfile(e:FormEvent){e.preventDefault();try{setBusy(true);const {error}=await supabase.from('eco_profiles').update({display_name:profileName,phone_number:profilePhone||null}).eq('user_id',session.user.id);if(error)throw error;await supabase.auth.updateUser({data:{display_name:profileName}});await loadAll();setMsg(t('Wasifu umesasishwa.','Profile updated.'));}catch(e:any){setMsg(e.message||String(e));}finally{setBusy(false);}}
 async function exportChart(button:HTMLElement,mode:'png'|'copy'){const svg=button.closest('.panel')?.querySelector('svg');if(!svg){setMsg(t('Chati haijapatikana.','Chart not found.'));return;}const clone=svg.cloneNode(true) as SVGSVGElement;clone.setAttribute('xmlns','http://www.w3.org/2000/svg');const xml=new XMLSerializer().serializeToString(clone);const blob=new Blob([xml],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);const img=new Image();img.onload=async()=>{const box=svg.getBoundingClientRect();const canvas=document.createElement('canvas');canvas.width=Math.max(900,Math.round(box.width*2));canvas.height=Math.max(500,Math.round(box.height*2));const ctx=canvas.getContext('2d');if(!ctx){URL.revokeObjectURL(url);return;}ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);canvas.toBlob(async png=>{if(!png)return;if(mode==='copy'&&navigator.clipboard&&'write' in navigator.clipboard){try{await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);setMsg(t('Chati imenakiliwa kama picha.','Chart copied as an image.'));}catch{const a=document.createElement('a');a.href=URL.createObjectURL(png);a.download='ECO_CONNECT_chart.png';a.click();setMsg(t('Imeshindikana kunakili; picha imepakuliwa.','Copy unavailable; chart image downloaded.'));}}else{const a=document.createElement('a');a.href=URL.createObjectURL(png);a.download='ECO_CONNECT_chart.png';a.click();setMsg(t('Chati imepakuliwa kama PNG.','Chart downloaded as PNG.'));}},'image/png');};img.onerror=()=>{URL.revokeObjectURL(url);setMsg(t('Imeshindikana kuandaa picha ya chati.','Could not render chart image.'));};img.src=url;}
 const chartTools=<div className="chart-export-tools"><button type="button" className="secondary-btn" onClick={e=>void exportChart(e.currentTarget,'copy')}>{t('Nakili chati','Copy chart')}</button><button type="button" className="secondary-btn" onClick={e=>void exportChart(e.currentTarget,'png')}>{t('Pakua PNG','Download PNG')}</button></div>;
 async function upload(file:File,bucket:string,folder:string){const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`${folder}/${crypto.randomUUID()}-${safe}`;const {error}=await supabase.storage.from(bucket).upload(path,file,{upsert:false});if(error)throw error;return path;}

 async function loadBrandAssets(){
  // Read only the public branding path through a restricted RPC. The logo
  // itself is delivered through a short-lived signed URL, not a public bucket.
  try{
   const {data:path,error}=await supabase.rpc('eco_public_brand_logo_path');
   if(error)throw error;
   if(path){
    const {data:signed,error:signedError}=await supabase.storage.from('eco-brand-assets').createSignedUrl(path,3600);
    if(signedError)throw signedError;
    const url=signed?.signedUrl||'';
    if(!url)throw new Error('Logo URL is unavailable');
    setLogoPath(path);
    setLogoUrl(url);
    try{localStorage.setItem('eco-connect-logo-path',path);localStorage.setItem('eco-connect-logo-url',url);}catch{}
   }else{
    setLogoPath('');setLogoUrl('');
    try{localStorage.removeItem('eco-connect-logo-path');localStorage.removeItem('eco-connect-logo-url');}catch{}
   }
  }catch(error){
   // Retain a previously cached logo if the restricted public lookup fails.
   try{
    const cachedUrl=localStorage.getItem('eco-connect-logo-url')||'';
    const cachedPath=localStorage.getItem('eco-connect-logo-path')||'';
    if(cachedUrl)setLogoUrl(cachedUrl);
    if(cachedPath)setLogoPath(cachedPath);
   }catch{}
  }
  if(!session?.user?.id){setAvatarUrl('');return;}
  const avatar=profile?.avatar_path||'';
  setAvatarUrl(avatar?supabase.storage.from('eco-brand-assets').getPublicUrl(avatar).data.publicUrl:'');
 }

 async function saveMyAvatar(file?:File){
  if(!file||!session?.user?.id)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){
   setMsg(t('Chagua PNG, JPG au WEBP isiyozidi 2 MB.','Choose PNG, JPG or WEBP up to 2 MB.'));
   return;
  }
  setBusy(true);
  try{
   const oldPath=profile?.avatar_path||'';
   const path=await upload(file,'eco-brand-assets',`avatars/${session.user.id}`);
   const {error}=await supabase.rpc('update_my_eco_avatar',{p_avatar_path:path});
   if(error)throw error;
   const url=supabase.storage.from('eco-brand-assets').getPublicUrl(path).data.publicUrl;
   setAvatarUrl(url);
   setProfile(prev=>prev?{...prev,avatar_path:path}:prev);
   if(oldPath)await supabase.storage.from('eco-brand-assets').remove([oldPath]);
   setMsg(t('Picha ya wasifu imehifadhiwa.','Profile photo saved.'));
  }catch(error:any){setMsg(t('Imeshindikana kuhifadhi picha: ','Could not save photo: ')+(error.message||String(error)));}
  finally{setBusy(false);}
 }

 async function saveAppLogo(file?:File){
  if(!file||!isAdmin)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){
   setMsg(t('Chagua PNG, JPG au WEBP isiyozidi 2 MB.','Choose PNG, JPG or WEBP up to 2 MB.'));
   return;
  }
  setBusy(true);
  try{
   const oldPath=logoPath;
   const path=await upload(file,'eco-brand-assets','logos');
   const {error}=await supabase.from('eco_app_settings').update({logo_path:path,updated_at:new Date().toISOString(),updated_by:session.user.id}).eq('id','branding');
   if(error)throw error;
   setLogoPath(path);
   setLogoUrl(supabase.storage.from('eco-brand-assets').getPublicUrl(path).data.publicUrl);
   if(oldPath)await supabase.storage.from('eco-brand-assets').remove([oldPath]);
   setMsg(t('Logo ya mfumo imehifadhiwa.','System logo saved.'));
  }catch(error:any){setMsg(t('Imeshindikana kuhifadhi logo: ','Could not save logo: ')+(error.message||String(error)));}
  finally{setBusy(false);}
 }

 async function saveGroup(e:FormEvent){e.preventDefault();if(!isAdmin)return setMsg(t('Msimamizi mkuu pekee ndiye anayeruhusiwa kusimamia vikundi.','Only the system administrator can manage groups.'));setBusy(true);const payload={...groupForm};let groupId=editGroup;let error:any=null;if(editGroup){const r=await supabase.from('eco_groups').update(payload).eq('id',editGroup);error=r.error;}else{const r=await supabase.from('eco_groups').insert(payload).select('id').single();error=r.error;groupId=r.data?.id||null;}if(!error&&groupId&&groupBankForm.bank_name&&groupBankForm.account_holder){const bank=await supabase.from('eco_bank_accounts').insert({group_id:groupId,...groupBankForm});error=bank.error;}if(error)setMsg(error.message);else{setGroupForm({group_name:'',shehia:'',village:''});setGroupBankForm({bank_name:'',branch:'',account_holder:'',account_number:''});setEditGroup(null);setShowGroupForm(false);setSelectedGroup(null);await loadAll();setMsg(t('Kikundi kimehifadhiwa.','Group saved.'));}setBusy(false);}
 async function saveMember(e:FormEvent){e.preventDefault();if(!hasPermission('can_register_members'))return setMsg(t('Huna ruhusa ya kusajili au kubadilisha wanachama.','You do not have permission to register or edit members.'));setBusy(true);const payload={...memberForm,opening_initial_savings_tzs:Number(memberForm.opening_initial_savings_tzs||0),opening_total_savings_tzs:Number(memberForm.opening_total_savings_tzs||0),registered_at:editMember?undefined:dateToday(),created_by:session.user.id};const q=editMember?supabase.from('eco_members').update(payload).eq('id',editMember):supabase.from('eco_members').insert(payload);const {error}=await q;if(error)setMsg(error.message);else{setMemberForm({full_name:'',gender:'F',education_level:'',primary_livelihood:'',village:'',group_id:'',opening_initial_savings_tzs:'0',opening_total_savings_tzs:'0'});setEditMember(null);setShowMemberForm(false);setSelectedMember(null);await loadAll();setMsg(t('Taarifa za mwanachama zimehifadhiwa.','Member details saved.'));}setBusy(false);}
 async function archiveMember(m:Row){if(!isAdmin)return setMsg(t('Msimamizi mkuu pekee ndiye anayeruhusiwa kusitisha mwanachama.','Only the system administrator can deactivate a member.'));const reason=window.prompt(t('Andika sababu ya kumfutia/kumsitisha mwanachama. Rekodi za fedha zitabaki.','Enter the reason for deactivating this member. Financial records will be retained.'));if(!reason?.trim())return setMsg(t('Sababu inahitajika; hakuna kilichofutwa.','A reason is required; nothing was changed.'));setBusy(true);const {error}=await supabase.from('eco_members').update({registration_status:'EXITED',registration_change_reason:reason.trim()}).eq('id',m.id);if(error)setMsg(error.message);else{setSelectedMember(null);await loadAll();setMsg(t('Mwanachama amesitishwa; historia ya fedha imehifadhiwa.','Member deactivated; financial history retained.'));}setBusy(false);}
 async function archiveGroup(g:Row){if(!isAdmin)return setMsg(t('Msimamizi mkuu pekee ndiye anayeruhusiwa kufunga kikundi.','Only the system administrator can close a group.'));const reason=window.prompt(t('Andika sababu ya kufunga/kufuta kikundi. Historia itabaki.','Enter the reason for closing this group. History will be retained.'));if(!reason?.trim())return setMsg(t('Sababu inahitajika; hakuna kilichobadilishwa.','A reason is required; nothing was changed.'));setBusy(true);const {error}=await supabase.from('eco_groups').update({is_active:false,archive_reason:reason.trim()}).eq('id',g.id);if(error)setMsg(error.message);else{setSelectedGroup(null);await loadAll();setMsg(t('Kikundi kimefungwa bila kufuta historia yake.','Group closed without deleting its history.'));}setBusy(false);}
 async function saveTransaction(e:FormEvent){e.preventDefault();if(!hasPermission('can_record_deposits'))return setMsg(t('Huna ruhusa ya kurekodi amana au marejesho.','You do not have permission to record deposits or repayments.'));if(!chosenMember)return setMsg(t('Chagua mwanachama sahihi.','Select a valid member.'));setBusy(true);const id=`ECO-TX-${crypto.randomUUID()}`;const {error}=await supabase.from('eco_monthly_transactions').insert({member_id:chosenMember.id,group_id:chosenMember.group_id,amount_tzs:Number(txForm.amount_tzs),transaction_id:id,deposit_type:txForm.deposit_type,transaction_date:txForm.transaction_date,source:'APP',entered_by:session.user.id});if(error)setMsg(error.message);else{if(txForm.phone_number&&txForm.consent){await supabase.from('eco_sms_outbox').insert({sms_id:`SMS-${crypto.randomUUID()}`,member_id:chosenMember.id,group_id:chosenMember.group_id,phone_number:txForm.phone_number,sms_type:'TRANSACTION_CONFIRMATION',reference_id:id,message_body:`ECO CONNECT: ${txForm.deposit_type} TZS ${money(txForm.amount_tzs)} received on ${txForm.transaction_date}. Ref ${id}`,consent_confirmed:true,created_by:session.user.id});}setTxForm({member_id:'',amount_tzs:'',deposit_type:'CASH DEPOSIT',transaction_date:'',phone_number:'',consent:false});await loadAll();setMsg(t('Muamala umehifadhiwa.','Transaction saved.'));}setBusy(false);}
 async function saveLoan(e:FormEvent){e.preventDefault();if(!hasPermission('can_record_loans'))return setMsg(t('Huna ruhusa ya kurekodi utoaji wa mikopo.','You do not have permission to record loan disbursements.'));if(!loanMember)return setMsg(t('Chagua mwanachama sahihi.','Select a valid member.'));const current=master.find(m=>m.id===loanMember.id);if(current?.loan_status_current==='Outstanding')return setMsg(t('Mwanachama ana mkopo unaodaiwa; lazima alipe kwanza.','Member has an outstanding loan and must clear it first.'));setBusy(true);const id=`ECO-LOAN-${crypto.randomUUID()}`;const {error}=await supabase.from('eco_loan_register').insert({member_id:loanMember.id,group_id:loanMember.group_id,loan_received_tzs:Number(loanForm.loan_received_tzs),transaction_id:id,loan_date:loanForm.loan_date,loan_circle:loanForm.loan_circle||'CYCLE 1',source:'APP',entered_by:session.user.id});if(error)setMsg(error.message);else{if(loanForm.phone_number&&loanForm.consent)await supabase.from('eco_sms_outbox').insert({sms_id:`SMS-${crypto.randomUUID()}`,member_id:loanMember.id,group_id:loanMember.group_id,phone_number:loanForm.phone_number,sms_type:'LOAN_DISBURSEMENT',reference_id:id,message_body:`ECO CONNECT: Loan TZS ${money(loanForm.loan_received_tzs)} issued on ${loanForm.loan_date}. Repayment period: 6 months. Ref ${id}`,consent_confirmed:true,created_by:session.user.id});setLoanForm({member_id:'',loan_received_tzs:'',loan_date:'',loan_circle:'',phone_number:'',consent:false});await loadAll();setMsg(t('Mkopo umehifadhiwa.','Loan saved.'));}setBusy(false);}
 async function createSystemUser(e:FormEvent){
  e.preventDefault();
  if(!isAdmin)return setMsg(t('Msimamizi mkuu pekee ndiye anayeruhusiwa kusajili akaunti.','Only the system administrator can create accounts.'));
  const globalRoles=['WCS_STAFF','COORDINATOR'];
  const memberRoles=['GROUP_LEADER','GROUP_SECRETARY','GROUP_TREASURER'];
  const groupRoles=[...memberRoles,'BANK_REPRESENTATIVE'];
  const titleRole:Record<string,string>={
   'Group Chairperson':'GROUP_LEADER','Group Leader':'GROUP_LEADER',
   'Group Secretary':'GROUP_SECRETARY','Group Treasurer':'GROUP_TREASURER',
   'Bank Representative':'BANK_REPRESENTATIVE'
  };
  const accountRole=globalRoles.includes(userForm.role)?userForm.role:(titleRole[userForm.job_title]||'');
  if(!userForm.display_name.trim()||!userForm.email.trim()||!userForm.job_title)return setMsg(t('Jaza jina, email na cheo cha mtumiaji.','Enter the user name, email and job title.'));
  if(!accountRole||(!globalRoles.includes(accountRole)&&!groupRoles.includes(accountRole)))return setMsg(t('Cheo hakijatambuliwa. Chagua nafasi sahihi.','The selected job title is not recognised. Choose a valid role.'));
  if(groupRoles.includes(accountRole)&&userForm.group_ids.length!==1)return setMsg(t('Chagua kikundi kimoja tu kwa mtumiaji huyu.','Select exactly one group for this user.'));
  if(memberRoles.includes(accountRole)&&!userForm.member_id)return setMsg(t('Chagua mwanachama hai atakayehusishwa na nafasi hii.','Select an active member to link to this role.'));
  if(accountRole==='BANK_REPRESENTATIVE'&&userForm.member_id)return setMsg(t('Mwakilishi wa benki anahitaji kikundi tu; si lazima awe mwanachama.','A bank representative needs a group assignment; a member record is not required.'));
  if(globalRoles.includes(accountRole)&&(userForm.member_id||userForm.group_ids.length))return setMsg(t('WCS Staff na Coordinator hawahitaji kuunganishwa na kikundi.','WCS Staff and Coordinators do not need a group assignment.'));
  setBusy(true);
  let avatar_url='';
  try{if(newUserPhoto){const path=await upload(newUserPhoto,'eco-brand-assets','avatars');avatar_url=supabase.storage.from('eco-brand-assets').getPublicUrl(path).data.publicUrl;}}catch(e:any){setBusy(false);return setMsg(e.message||String(e));}
  const {data,error}=await supabase.functions.invoke('eco-admin-create-user',{body:{...userForm,avatar_url,role:accountRole,member_id:memberRoles.includes(accountRole)?userForm.member_id:null,group_ids:globalRoles.includes(accountRole)?[]:userForm.group_ids}});
  if(error){
   let detail=error.message||'';
   try{const responseBody=await (error as any).context?.clone?.().json?.();if(responseBody?.code==='EMAIL_ALREADY_EXISTS')detail='EMAIL_ALREADY_EXISTS';else if(responseBody?.error)detail=responseBody.error;}catch{}
   setMsg(accountErrorMessage(detail));
  }else if(data?.error)setMsg(accountErrorMessage(data.code||data.error));
  else{
   if(avatar_url){const createdProfile=await supabase.from('eco_profiles').select('user_id').eq('username',userForm.email.trim().toLowerCase()).maybeSingle();if(createdProfile.data?.user_id)await supabase.from('eco_profiles').update({avatar_url}).eq('user_id',createdProfile.data.user_id);}
   setShowUserForm(false);setNewUserPhoto(null);
   setUserForm({display_name:'',email:'',phone_number:'',role:'GROUP_LEADER',job_title:'',member_id:'',group_ids:[]});
   const ur=await supabase.from('eco_profiles').select('*').order('display_name');setUserRows(ur.data||[]);
   setMsg(t('Akaunti imetengenezwa na mwaliko umetumwa kwa email. Ruhusa zimewekwa kulingana na cheo.','Account created and invitation sent by email. Permissions were assigned from the job title.'));
  }
  setBusy(false);
 }
async function approveSignupRequest(request:Row){
  if(!isAdmin)return;
  const needsGroup=!['WCS_STAFF','COORDINATOR'].includes(reviewRole);
  if(needsGroup&&!reviewGroupId){setMsg(t('Chagua kikundi kabla ya kuidhinisha.','Select a group before approving.'));return;}
  setBusy(true);setMsg('');
  try{
   const {error}=await supabase.rpc('eco_approve_signup_request',{
    p_request_id:request.id,p_role:reviewRole,
    p_group_ids:needsGroup?[reviewGroupId]:[],p_can_edit_transactions:reviewCanEdit
   });
   if(error)throw error;
   setMsg(t('Ombi limeidhinishwa na akaunti imewezeshwa.','Application approved and account activated.'));
   await loadAll();
  }catch(e:any){setMsg(e.message||String(e));}finally{setBusy(false);}
 }
 async function rejectSignupRequest(request:Row){
  if(!isAdmin)return;
  const note=window.prompt(t('Sababu ya kukataa (si lazima):','Reason for rejection (optional):'))||'';
  setBusy(true);setMsg('');
  try{
   const {error}=await supabase.rpc('eco_reject_signup_request',{p_request_id:request.id,p_review_notes:note});
   if(error)throw error;
   setMsg(t('Ombi limekataliwa.','Application rejected.'));
   await loadAll();
  }catch(e:any){setMsg(e.message||String(e));}finally{setBusy(false);}
 }
 async function deleteSignupRequest(request:Row){
  if(!isAdmin||!window.confirm(t('Futa ombi hili la usajili?','Delete this registration request?')))return;
  setBusy(true);setMsg('');
  try{
   const {error}=await supabase.from('eco_signup_requests').delete().eq('id',request.id);
   if(error)throw error;
   setMsg(t('Ombi limefutwa. Akaunti ya uthibitisho haijafutwa kwenye Auth.','Application deleted. The verified Auth identity was not deleted.'));
   await loadAll();
  }catch(e:any){setMsg(e.message||String(e));}finally{setBusy(false);}
 }
 async function submitApplication(e:FormEvent){e.preventDefault();const m=member(appForm.member_id);if(!m||!appFile||!planFile)return setMsg(t('Chagua mwanachama na pakia fomu iliyosainiwa pamoja na business plan.','Select a member and upload the signed form and business plan.'));setBusy(true);try{const applicationPath=await upload(appFile,'loan-documents','applications');const planPath=await upload(planFile,'loan-documents','business-plans');const ref=`ECO-APP-${crypto.randomUUID()}`;const {error}=await supabase.from('eco_loan_applications').insert({application_ref:ref,member_id:m.id,group_id:m.group_id,requested_amount_tzs:Number(appForm.requested_amount_tzs),status:'SUBMITTED',application_file_path:applicationPath,business_plan_file_path:planPath,submitted_at:new Date().toISOString(),created_by:session.user.id});if(error)throw error;setMsg(t('Ombi limewasilishwa. Taarifa za mashahidi zinahitaji sehemu maalum kwenye database ili zihifadhiwe salama.','Application submitted. Witness details need dedicated database fields to be stored safely.'));setAppForm({member_id:'',requested_amount_tzs:'',witness1_name:'',witness1_phone:'',witness2_name:'',witness2_phone:''});setAppFile(null);setPlanFile(null);setShowApplicationForm(false);await loadAll();}catch(err:any){setMsg(err.message||String(err));}setBusy(false);}
 async function decide(app:Row,stage:string,decision:string){if(!canActOnStage(app,stage))return setMsg(t('Huna ruhusa ya kufanya hatua hii ya idhini.','You are not authorised to take this approval step.'));setBusy(true);const {error}=await supabase.from('eco_loan_approvals').upsert({application_id:app.id,approval_stage:stage,decision,comments:'',decided_by:session.user.id,decided_at:new Date().toISOString()},{onConflict:'application_id,approval_stage'});if(error)setMsg(error.message);else{const status=decision==='REJECTED'?'REJECTED':stage==='WCS_STAFF'?'COORDINATOR_REVIEW':stage==='COORDINATOR'?'GROUP_CONFIRMATION':stage==='BANK_REPRESENTATIVE'?'APPROVED':'GROUP_CONFIRMATION';await supabase.from('eco_loan_applications').update({status}).eq('id',app.id);await loadAll();}setBusy(false);}
 async function queueSms(e:FormEvent){e.preventDefault();if(!hasPermission('can_manage_sms'))return setMsg(t('Huna ruhusa ya kusimamia SMS.','You do not have permission to manage SMS.'));setBusy(true);const m=member(smsForm.member_id);const gid=m?.group_id||smsForm.group_id;const {error}=await supabase.from('eco_sms_outbox').insert({sms_id:`SMS-${crypto.randomUUID()}`,member_id:m?.id||null,group_id:gid||null,phone_number:smsForm.phone_number,sms_type:smsForm.sms_type,message_body:smsForm.message_body,scheduled_at:smsForm.scheduled_at||null,consent_confirmed:smsForm.consent,created_by:session.user.id});if(error)setMsg(error.message);else{setSmsForm({group_id:'',member_id:'',phone_number:'',sms_type:'GENERAL',message_body:'',scheduled_at:'',consent:false});await loadAll();setMsg(t('Ujumbe umewekwa kwenye foleni; haujatumwa mpaka gateway iunganishwe.','Message queued; it is not sent until an SMS gateway is connected.'));}setBusy(false);}
 async function saveBankAccount(e:FormEvent){e.preventDefault();if(!isAdmin)return setMsg(t('Msimamizi mkuu pekee ndiye anayeruhusiwa kusajili akaunti za benki.','Only the system administrator can register bank accounts.'));setBusy(true);const {error}=await supabase.from('eco_bank_accounts').insert(bankForm);if(error)setMsg(error.message);else{setBankForm({group_id:'',bank_name:'',branch:'',account_holder:'',account_number:''});await loadAll();}setBusy(false);}
 async function saveBankTx(e:FormEvent){e.preventDefault();if(!isAdmin&&!isManager)return setMsg(t('Huna ruhusa ya kurekodi miamala ya benki.','You do not have permission to record bank transactions.'));setBusy(true);const {error}=await supabase.from('eco_bank_transactions').insert({...bankTxForm,amount_tzs:Number(bankTxForm.amount_tzs),created_by:session.user.id});if(error)setMsg(error.message);else{setBankTxForm({bank_account_id:'',transaction_date:'',transaction_type:'CREDIT',amount_tzs:'',reference:'',description:''});await loadAll();}setBusy(false);}
 const shownTx=transactions.filter(r=>(groupFilter==='ALL'||r.group_id===groupFilter)&&(!fromDate||r.transaction_date>=fromDate)&&(!toDate||r.transaction_date<=toDate));
 const showTable=(rows:Row[],cols:[string,string][],file:string)=> <><div className="ec-toolbar"><input className="search-input" placeholder={t('Tafuta...','Search...')} value={search} onChange={e=>setSearch(e.target.value)}/><button className="secondary-btn" onClick={()=>csv(rows,file)}>{t('Pakua CSV','Download CSV')}</button></div><div className="table-wrap"><table><thead><tr>{cols.map(([k,l])=><th key={k}>{l}</th>)}</tr></thead><tbody>{rows.filter(r=>!search||JSON.stringify(r).toLowerCase().includes(search.toLowerCase())).map((r,i)=><tr key={r.id||i}>{cols.map(([k])=><td key={k}>{k==='group_id'?groupName(r[k]):k==='member_id'?member(r[k])?.full_name||r[k]:k.endsWith('_tzs')||k.includes('amount')?money(r[k]):String(r[k]??'—')}</td>)}</tr>)}</tbody></table></div></>;
 const normalizeKey=(value:any)=>String(value??'').trim().toLocaleLowerCase().replace(/\s+/g,' ');
 const readField=(row:Row,key:string)=>row[key]??'';
 const handleExcelFile=async(file?:File)=>{
  if(!file)return;
  setExcelError('');setExcelResult('');setExcelSheets([]);setExcelFileName(file.name);
  if(!/\.xlsx$/i.test(file.name)){setExcelError(t('Tafadhali chagua Excel workbook ya .xlsx.','Please select an .xlsx Excel workbook.'));return;}
  try{
   const parsed=await readExcelWorkbook(file);
   const required=['Users','Deposits','Loans','Reports','Bank Accounts','Bank Transactions'];
   const missing=required.filter(name=>!parsed.some(sheet=>normalizeKey(sheet.name)===normalizeKey(name)));
   if(missing.length)throw new Error(t('Sheets hazijapatikana: ','Missing sheets: ')+missing.join(', '));
   setExcelSheets(parsed);
  }catch(error:any){setExcelError(error?.message||t('Imeshindikana kusoma Excel.','Could not read Excel workbook.'));}
 };
 const importExcelWorkbook=async()=>{
  if(!excelSheets.length||!session?.user?.id||!isAdmin)return;
  const confirmed=window.confirm(t('Una uhakika? Mfumo utaoanisha Old Member ID na Member ID mpya. Wanachama wasiokuwepo kwenye sheet ya Users wataondolewa kwenye orodha hai (watakuwa EXITED), lakini historia ya akiba, mikopo na miamala haitafutwa.','Continue? The importer will match Old Member ID to the new Member ID. Members absent from the Users sheet will be removed from the active list (marked EXITED), while savings, loans and transaction history will be retained.'));
  if(!confirmed)return;
  setExcelImporting(true);setExcelError('');setExcelResult('');
  const counts={groups:0,members:0,membersHidden:0,deposits:0,depositsUpdated:0,loans:0,loansUpdated:0,accounts:0,accountsUpdated:0,bankTransactions:0,skipped:0};
  const problems:string[]=[];
  const getSheet=(name:string)=>excelSheets.find(x=>normalizeKey(x.name)===normalizeKey(name))?.rows||[];
  const users=getSheet('Users').filter(r=>String(readField(r,'Member ID')).trim()&&String(readField(r,'Full Name')).trim());
  const deposits=getSheet('Deposits').filter(r=>String(readField(r,'Deposit ID')).trim()&&String(readField(r,'Member ID')).trim()&&excelNumber(readField(r,'Deposit Amount'))>0);
  const loansData=getSheet('Loans').filter(r=>String(readField(r,'Loan ID')).trim()&&String(readField(r,'Member ID')).trim()&&excelNumber(readField(r,'Loan Received'))>0);
  const accountRows=getSheet('Bank Accounts').filter(r=>String(readField(r,'Bank Name')).trim()&&String(readField(r,'Account Number')).trim());
  const bankTxRows=getSheet('Bank Transactions').filter(r=>readField(r,'Date')!==''&&String(readField(r,'Account Number')).trim()&&excelNumber(readField(r,'Amount (TZS)'))>0);
  try{
   // Groups are matched by their Excel group name; missing groups are created without deleting existing groups.
   const groupMap=new Map<string,string>();
   const existingGroups=await supabase.from('eco_groups').select('id,group_name,village');
   if(existingGroups.error)throw existingGroups.error;
   (existingGroups.data||[]).forEach(g=>groupMap.set(normalizeKey(g.group_name),g.id));
   const groupCandidates=new Map<string,Row>();
   [...users,...deposits,...loansData].forEach(r=>{
    const name=String(readField(r,'Group Name')||readField(r,'Group')).trim();
    if(name&&!groupCandidates.has(normalizeKey(name)))groupCandidates.set(normalizeKey(name),r);
   });
   for(const [key,row] of groupCandidates){
    if(groupMap.has(key))continue;
    const groupName=String(readField(row,'Group Name')||readField(row,'Group')).trim();
    const village=String(readField(row,'Village Name')||readField(row,'Village')).trim();
    const created=await supabase.from('eco_groups').insert({group_name:groupName,village:village||null,is_active:true}).select('id').single();
    if(created.error)throw new Error(`Kikundi ${groupName}: ${created.error.message}`);
    groupMap.set(key,created.data.id);counts.groups++;
   }
   // Members: Initial Deposit is the opening balance. Deposits in the Deposits sheet are imported separately.
   const currentMembers=await supabase.from('eco_members').select('id,member_code,full_name,group_id,gender,village,education_level,primary_livelihood,registration_status');
   if(currentMembers.error)throw currentMembers.error;
   const memberMap=new Map<string,string>();
   const memberNameGroupMap=new Map<string,string[]>();
   const memberCodeOwner=new Map<string,string>();
   const importedMemberIds=new Set<string>();
   (currentMembers.data||[]).forEach(m=>{
    const codeKey=normalizeKey(m.member_code);
    if(codeKey){memberMap.set(codeKey,m.id);memberCodeOwner.set(codeKey,m.id);}
    const identityKey=`${normalizeKey(m.full_name)}|${m.group_id}|${normalizeKey(m.gender)}|${normalizeKey(m.village)}|${normalizeKey(m.education_level)}|${normalizeKey(m.primary_livelihood)}`;
    if(normalizeKey(m.full_name)){const ids=memberNameGroupMap.get(identityKey)||[];ids.push(m.id);memberNameGroupMap.set(identityKey,ids);}
   });
   const workbookCodes=new Map<string,string>();
   for(const row of users){
    const code=String(readField(row,'Member ID')).trim();
    const oldCode=String(readField(row,'Old Member ID')).trim();
    const fullName=String(readField(row,'Full Name')).trim();
    const groupId=groupMap.get(normalizeKey(readField(row,'Group Name')));
    if(!groupId){problems.push(`Member ${code}: group not found`);counts.skipped++;continue;}
    if(!code||!fullName){counts.skipped++;continue;}
    const codeKey=normalizeKey(code); const oldKey=normalizeKey(oldCode);
    const priorWorkbookOwner=workbookCodes.get(codeKey);
    if(priorWorkbookOwner&&priorWorkbookOwner!==normalizeKey(oldCode)){problems.push(`Member ${code}: duplicate new ID in uploaded Users sheet`);counts.skipped++;continue;}
    workbookCodes.set(codeKey,oldKey||codeKey);
    const initialSavings=excelNumber(readField(row,'Initial Deposit'));
    const initialLoan=excelNumber(readField(row,'Initial Loan'));
    const base={member_code:code,full_name:fullName,gender:String(readField(row,'Gender')).trim()||null,education_level:String(readField(row,'Education Level')).trim()||null,primary_livelihood:String(readField(row,'Primary Livelihood')).trim()||null,village:String(readField(row,'Village Name')).trim()||null,group_id:groupId,registration_status:'ACTIVE'};
    // Match in this order: current ID, legacy ID, then a unique exact name + group.
    let existingId=memberMap.get(codeKey)||(oldKey?memberMap.get(oldKey):undefined);
    if(!existingId){
     const matches=memberNameGroupMap.get(`${normalizeKey(fullName)}|${groupId}|${normalizeKey(readField(row,'Gender'))}|${normalizeKey(readField(row,'Village Name'))}|${normalizeKey(readField(row,'Education Level'))}|${normalizeKey(readField(row,'Primary Livelihood'))}`)||[];
     if(matches.length===1)existingId=matches[0];
     else if(matches.length>1){problems.push(`Member ${code} (${fullName}): jina linalingana na zaidi ya rekodi moja ndani ya kikundi; imeachwa kwa uhakiki`);counts.skipped++;continue;}
    }
    const codeOwner=memberCodeOwner.get(codeKey);
    if(codeOwner&&existingId&&codeOwner!==existingId){problems.push(`Member ${code}: ID mpya tayari inamilikiwa na mwanachama mwingine; imeachwa`);counts.skipped++;continue;}
    if(existingId){
     const updated=await supabase.from('eco_members').update({...base,opening_initial_savings_tzs:initialSavings,opening_total_savings_tzs:initialSavings,opening_total_loan_received_tzs:initialLoan}).eq('id',existingId);
     if(updated.error)throw new Error(`Member ${code}: ${updated.error.message}`);
     counts.members++;
    }else{
     const created=await supabase.from('eco_members').insert({...base,opening_initial_savings_tzs:initialSavings,opening_total_savings_tzs:initialSavings,opening_total_loan_received_tzs:initialLoan,opening_total_loan_paid_tzs:0,opening_historical_loan_paid_tzs:0,created_by:session.user.id}).select('id').single();
     if(created.error)throw new Error(`Member ${code}: ${created.error.message}`);
     existingId=created.data.id;counts.members++;
    }
    // Both legacy and current Excel IDs now resolve to the same database member.
    if(!existingId)throw new Error(`Member ${code}: database ID could not be resolved.`);
    memberMap.set(codeKey,existingId);
    importedMemberIds.add(existingId);
    if(oldKey)memberMap.set(oldKey,existingId);
    memberCodeOwner.set(codeKey,existingId);
   }
   // The latest Users sheet is authoritative for the active Members list. Retain old rows and all financial history.
   if(users.length>0 && importedMemberIds.size===users.length){
    const staleMemberIds=(currentMembers.data||[]).filter(m=>!importedMemberIds.has(m.id)&&m.registration_status!=='EXITED').map(m=>m.id);
    if(staleMemberIds.length){
     const hidden=await supabase.from('eco_members').update({registration_status:'EXITED',registration_change_reason:'Not present in the latest uploaded Credit and Savings Registry Users sheet; financial history retained.'}).in('id',staleMemberIds);
     if(hidden.error)throw new Error('Members list sync failed: '+hidden.error.message);
     counts.membersHidden=staleMemberIds.length;
    }
   }else{
    problems.push('Member list sync skipped: some Users rows were not safely matched. Existing members were not deactivated.');
   }
   // Deposits and loans use their workbook IDs as transaction IDs to make repeat imports idempotent.
   const depositIds=deposits.map(r=>String(readField(r,'Deposit ID')).trim());
   const existingTx=depositIds.length?await supabase.from('eco_monthly_transactions').select('id,transaction_id').in('transaction_id',depositIds):{data:[],error:null};
   if(existingTx.error)throw existingTx.error;
   const txIds=new Map<string,string>((existingTx.data||[]).map(x=>[normalizeKey(x.transaction_id),x.id] as [string,string]));
   for(const row of deposits){
    const transactionId=String(readField(row,'Deposit ID')).trim();
    const existingTransactionId=txIds.get(normalizeKey(transactionId));
    const memberId=memberMap.get(normalizeKey(readField(row,'Member ID')));
    const groupId=groupMap.get(normalizeKey(readField(row,'Group')));
    const transactionDate=excelDate(readField(row,'Date'));
    if(!memberId||!groupId||!transactionDate){problems.push(`Deposit ${transactionId}: member, group au tarehe haijapatikana`);counts.skipped++;continue;}
    const depositPayload={member_id:memberId,group_id:groupId,amount_tzs:excelNumber(readField(row,'Deposit Amount')),transaction_id:transactionId,deposit_type:String(readField(row,'Deposit Type')||'CASH DEPOSIT'),transaction_date:transactionDate,source:'EXCEL_IMPORT',notes:'Imported from Credit and Savings Registry workbook',entered_by:session.user.id};
    const result:any=existingTransactionId?await supabase.from('eco_monthly_transactions').update(depositPayload).eq('id',existingTransactionId):await supabase.from('eco_monthly_transactions').insert(depositPayload).select('id').single();
    if(result.error)throw new Error(`Deposit ${transactionId}: ${result.error.message}`);
    if(existingTransactionId)counts.depositsUpdated++;else{counts.deposits++;txIds.set(normalizeKey(transactionId),result.data.id);}
   }
   const workbookLoanIds=loansData.map(r=>String(readField(r,'Loan ID')).trim());
   const existingLoans=workbookLoanIds.length?await supabase.from('eco_loan_register').select('id,transaction_id').in('transaction_id',workbookLoanIds):{data:[],error:null};
   if(existingLoans.error)throw existingLoans.error;
   const loanIds=new Map<string,string>((existingLoans.data||[]).map(x=>[normalizeKey(x.transaction_id),x.id] as [string,string]));
   for(const row of loansData){
    const transactionId=String(readField(row,'Loan ID')).trim();
    const existingLoanId=loanIds.get(normalizeKey(transactionId));
    const memberId=memberMap.get(normalizeKey(readField(row,'Member ID')));
    const groupId=groupMap.get(normalizeKey(readField(row,'Group')));
    const loanDate=excelDate(readField(row,'Date'));
    if(!memberId||!groupId||!loanDate){problems.push(`Loan ${transactionId}: member, group au tarehe haijapatikana`);counts.skipped++;continue;}
    const loanPayload={member_id:memberId,group_id:groupId,loan_received_tzs:excelNumber(readField(row,'Loan Received')),transaction_id:transactionId,loan_date:loanDate,loan_circle:null,source:'EXCEL_IMPORT',entered_by:session.user.id,loan_reason:String(readField(row,'Reason for Loan')||'').trim()||null};
    const result:any=existingLoanId?await supabase.from('eco_loan_register').update(loanPayload).eq('id',existingLoanId):await supabase.from('eco_loan_register').insert(loanPayload).select('id').single();
    if(result.error)throw new Error(`Loan ${transactionId}: ${result.error.message}`);
    if(existingLoanId)counts.loansUpdated++;else{counts.loans++;loanIds.set(normalizeKey(transactionId),result.data.id);}
   }
   // Bank accounts are matched by bank + account number; signatories are retained in account_holder.
   const currentAccounts=await supabase.from('eco_bank_accounts').select('id,bank_name,account_number,group_id');
   if(currentAccounts.error)throw currentAccounts.error;
   const accountMap=new Map<string,string>();
   (currentAccounts.data||[]).forEach(a=>accountMap.set(`${normalizeKey(a.bank_name)}|${normalizeKey(a.account_number)}`,a.id));
   for(const row of accountRows){
    const groupId=groupMap.get(normalizeKey(readField(row,'Group Name')));
    const bank=String(readField(row,'Bank Name')).trim();
    const number=String(readField(row,'Account Number')).trim().replace(/\.0$/,'');
    if(!groupId){problems.push(`Bank account ${number}: group not found`);counts.skipped++;continue;}
    const key=`${normalizeKey(bank)}|${normalizeKey(number)}`;
    const existingAccountId=accountMap.get(key);
    const signatories=[readField(row,"First Signatory's Name"),readField(row,"Second Signatory's Name")].map(x=>String(x||'').trim()).filter(Boolean).join(' / ');
    const accountPayload={group_id:groupId,bank_name:bank,account_holder:signatories||bank,account_number:number,currency:'TZS',is_active:true};
    const result:any=existingAccountId?await supabase.from('eco_bank_accounts').update(accountPayload).eq('id',existingAccountId):await supabase.from('eco_bank_accounts').insert(accountPayload).select('id').single();
    if(result.error)throw new Error(`Bank account ${number}: ${result.error.message}`);
    if(existingAccountId)counts.accountsUpdated++;else{counts.accounts++;accountMap.set(key,result.data.id);}
   }
   const allAccounts=await supabase.from('eco_bank_accounts').select('id,bank_name,account_number');
   if(allAccounts.error)throw allAccounts.error;
   const bankAccountMap=new Map<string,string>();
   (allAccounts.data||[]).forEach(a=>bankAccountMap.set(`${normalizeKey(a.bank_name)}|${normalizeKey(String(a.account_number??'').replace(/\.0$/,''))}`,a.id));
   for(const row of bankTxRows){
    const bank=String(readField(row,'Bank Name')).trim();
    const number=String(readField(row,'Account Number')).trim().replace(/\.0$/,'');
    const accountId=bankAccountMap.get(`${normalizeKey(bank)}|${normalizeKey(number)}`);
    const date=excelDate(readField(row,'Date'));
    const type=String(readField(row,'Transaction Type')).trim();
    const amount=excelNumber(readField(row,'Amount (TZS)'));
    if(!accountId||!date){problems.push(`Bank transaction ${number}: account au tarehe haijapatikana`);counts.skipped++;continue;}
    const duplicate=await supabase.from('eco_bank_transactions').select('id').eq('bank_account_id',accountId).eq('transaction_date',date).eq('transaction_type',type).eq('amount_tzs',amount).limit(1);
    if(duplicate.error)throw duplicate.error;
    if((duplicate.data||[]).length){counts.skipped++;continue;}
    const person=String(readField(row,'Name of Person Conducting Transaction')||'').trim();
    const result=await supabase.from('eco_bank_transactions').insert({bank_account_id:accountId,transaction_date:date,transaction_type:type,amount_tzs:amount,reference:null,description:person?`Conducted by: ${person}`:'Imported from Excel workbook',source:'EXCEL_IMPORT',created_by:session.user.id});
    if(result.error)throw new Error(`Bank transaction ${number}: ${result.error.message}`);
    counts.bankTransactions++;
   }
   await loadAll();
   setExcelResult(t('Import imekamilika. ','Import completed. ')+`Groups added: ${counts.groups}, Members processed: ${counts.members}, Old members hidden: ${counts.membersHidden}, Deposits added/updated: ${counts.deposits}/${counts.depositsUpdated}, Loans added/updated: ${counts.loans}/${counts.loansUpdated}, Bank accounts added/updated: ${counts.accounts}/${counts.accountsUpdated}, Bank transactions added: ${counts.bankTransactions}, Skipped: ${counts.skipped}.`+(problems.length?` ${t('Tahadhari','Warnings')}: ${problems.slice(0,8).join('; ')}`:''));
  }catch(error:any){setExcelError(error?.message||t('Import imeshindikana.','Import failed.'));}
  finally{setExcelImporting(false);}
 };
 const heading=(sw:string,en:string,subSw:string,subEn:string)=><div className="section-heading"><div><h2>{t(sw,en)}</h2><p>{t(subSw,subEn)}</p></div></div>;
 const buildAIContext=()=>{
  const scopedMembers=visibleMembers.filter(m=>m.registration_status==='ACTIVE');
  const scopedIds=new Set(scopedMembers.map(m=>m.id));
  const scopedMaster=master.filter(m=>scopedIds.has(m.id));
  const scopedGroups=profile?.role==='MEMBER'?accessibleGroups.filter(g=>scopedMembers.some(m=>m.group_id===g.id)):accessibleGroups;
  const scopedGroupIds=new Set(scopedGroups.map(g=>g.id));
  const scopedTransactions=transactions.filter(x=>scopedIds.has(x.member_id));
  const scopedLoans=loans.filter(x=>scopedIds.has(x.member_id));
  const sum=(rows:Row[],key:string)=>rows.reduce((a,r)=>a+Number(r[key]||0),0);
  const monthly:Record<string,{deposits:number;depositCount:number;loans:number;loanCount:number}>={};
  for(const x of scopedTransactions){const month=String(x.transaction_date||'').slice(0,7);if(!/^\d{4}-\d{2}$/.test(month))continue;monthly[month]??={deposits:0,depositCount:0,loans:0,loanCount:0};monthly[month].deposits+=Number(x.amount_tzs||0);monthly[month].depositCount++;}
  for(const x of scopedLoans){const month=String(x.loan_date||'').slice(0,7);if(!/^\d{4}-\d{2}$/.test(month))continue;monthly[month]??={deposits:0,depositCount:0,loans:0,loanCount:0};monthly[month].loans+=Number(x.loan_received_tzs||0);monthly[month].loanCount++;}
  const groupBreakdown=groupStats.filter(g=>scopedGroupIds.has(g.id)).map(g=>({group:g.group_name,shehia:g.shehia||'',activeMembers:g.count,women:g.women,men:g.men,savingsTZS:g.savings,loansTZS:g.loans,repaymentsTZS:g.paid,estimatedBalanceTZS:g.balance,repaymentCoveragePercent:Number(g.loans)>0?Number((Number(g.paid)/Number(g.loans)*100).toFixed(1)):null,outstandingLoanMembers:scopedMaster.filter(m=>m.group_id===g.id&&m.loan_status_current==='Outstanding').length}));
  const savingsTotal=sum(scopedMaster,'total_savings_current');const loansTotal=sum(scopedMaster,'total_loan_received_current');const repaymentsTotal=sum(scopedMaster,'total_loan_paid_workbook_compatible');
  const missingCoreFields=scopedMaster.filter(m=>m.total_savings_current==null||m.total_loan_received_current==null||m.balance_current==null).length;
  return {source:'ECO CONNECT live database',sourcePriority:'The live database is authoritative. Uploaded workbook summaries are reference material only and must never override current database totals.',generatedAt:new Date().toISOString(),currency:'TZS',scope:'Only groups and members visible to the signed-in user; aggregate data only.',overall:{groups:scopedGroups.length,activeMembers:scopedMembers.length,women:scopedMembers.filter(m=>m.gender==='F').length,men:scopedMembers.filter(m=>m.gender==='M').length,totalSavings:savingsTotal,totalLoans:loansTotal,totalRepayments:repaymentsTotal,repaymentCoveragePercent:loansTotal?Number((repaymentsTotal/loansTotal*100).toFixed(1)):null,outstandingLoanMembers:scopedMaster.filter(m=>m.loan_status_current==='Outstanding').length,depositTransactions:scopedTransactions.length,depositValueTZS:sum(scopedTransactions,'amount_tzs'),loanRecords:scopedLoans.length,loanValueRecordedTZS:sum(scopedLoans,'loan_received_tzs'),membersMissingCoreMasterValues:missingCoreFields},groupPerformance:groupBreakdown.sort((a,b)=>b.savingsTZS-a.savingsTZS),monthlyActivity:Object.entries(monthly).sort(([a],[b])=>a.localeCompare(b)).slice(-18).map(([month,v])=>({month,...v})),dataQuality:{membersWithoutCoreMasterValues:missingCoreFields,groupsWithoutActiveMembers:scopedGroups.filter(g=>!scopedMembers.some(m=>m.group_id===g.id)).map(g=>g.group_name)},interpretationRules:{repaymentCoverage:'Total workbook-compatible repayments divided by total loans received. This is a portfolio-level indicator, not proof that each loan is fully repaid.',estimatedBalance:'Member-ledger estimate only; not a bank-confirmed balance.',monthlyActivity:'Based on dated transaction/register rows currently loaded; it may not equal the opening Master Data snapshot.'},notes:'No member names, member IDs, phone numbers, emails, bank account numbers or individual transaction details are included.'};
 };
 const summarizeAIWorkbook=(sheets:ExcelSheet[])=>sheets.map(sheet=>{
  const rows=sheet.rows||[];const columns=Object.keys(rows[0]||{});const numeric:Record<string,any>={};const categorical:Record<string,any>={};const missing:Record<string,number>={};
  for(const col of columns){const vals=rows.map(r=>r[col]).filter(v=>v!==''&&v!==null&&v!==undefined);const sensitive=/name|email|phone|mobile|account|member|address|contact|namba|jina|nida|witness/i.test(col);const dateLike=/date|tarehe|month|mwezi/i.test(col);const nums=vals.map(v=>typeof v==='number'?v:Number(String(v).replace(/[, ]/g,''))).filter(v=>Number.isFinite(v));missing[col]=rows.length-vals.length;
   if(!sensitive&&!dateLike&&vals.length&&nums.length>=Math.max(3,Math.ceil(vals.length*.6))){const total=nums.reduce((a,b)=>a+b,0);numeric[col]={count:nums.length,sum:Number(total.toFixed(2)),average:Number((total/nums.length).toFixed(2)),min:Math.min(...nums),max:Math.max(...nums)};}
   else if(vals.length){const freq:Record<string,number>={};for(const v of vals){const k=sensitive?'[redacted]':String(v).slice(0,80);freq[k]=(freq[k]||0)+1;}categorical[col]=Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([value,count])=>({value,count}));}
  }
  const safeColumns=columns.filter(c=>!/(name|email|phone|mobile|account|member|address|contact|namba|jina|nida|witness)/i.test(c)).slice(0,10);
  const sampleRows=rows.slice(0,4).map(row=>Object.fromEntries(safeColumns.map(c=>[c,String(row[c]??'').slice(0,80)])));
  return {sheet:sheet.name,rowCount:rows.length,columns,numeric,categorical,missingValuesByColumn:missing,safeSampleRows:sampleRows};
 });
 const askAI=async(question:string)=>{if(!question.trim())return;setAiBusy(true);setAiError('');setAiAnswer('');try{const context={system:buildAIContext(),uploadedWorkbook:aiWorkbookContext};const {data,error}=await supabase.functions.invoke('eco-ai-analyst',{body:{question:question.trim(),context}});if(error)throw error;const answer=String(data?.answer||'');if(!answer)throw new Error('AI haikurudisha jibu.');setAiAnswer(answer);setAiHistory(prev=>[{question:question.trim(),answer},...prev].slice(0,8));}catch(e:any){setAiError(e?.message||'Imeshindikana kuwasiliana na huduma ya AI. Hakiki Edge Function na mipangilio ya AI provider.');}finally{setAiBusy(false);}};
 const handleAIWorkbook=async(file?:File)=>{if(!file)return;setAiError('');setAiWorkbookName(file.name);try{if(!file.name.toLowerCase().endsWith('.xlsx'))throw new Error('Chagua Excel workbook ya .xlsx.');const sheets=await readExcelWorkbook(file);if(!sheets.length)throw new Error('Hakuna sheets zilizosomwa kwenye workbook.');setAiWorkbookContext({fileName:file.name,sheets:summarizeAIWorkbook(sheets),note:'Workbook summarized in browser. Includes all-row numeric aggregates, category frequencies, missing-value counts and up to four privacy-filtered sample rows per sheet.'});}catch(e:any){setAiWorkbookContext(null);setAiError(e?.message||'Imeshindikana kusoma Excel workbook.');}};
 const field=(label:string,control:any)=><label className="ec-field">{label}{control}</label>;
 const renderPage=()=>{
 if(page==='dashboard')return <>
  <div className="dashboard-heading"><div>{heading('Muhtasari wa mfumo','System overview','Takwimu za moja kwa moja kutoka kwenye database.','Live figures from the database.')}</div><button className="refresh-btn" onClick={()=>void loadAll()} disabled={busy}><span>↻</span> {t('Sasisha taarifa','Refresh data')}</button></div>
  <div className="stats-grid dashboard-stats">
   <article className="stat-card"><div className="stat-top">{t('Wanachama hai','Active members')}<span className="stat-icon purple">♙</span></div><strong>{money(activeMembers)}</strong><small>{t('Wanachama waliosajiliwa','Registered members')}</small></article>
   <article className="stat-card"><div className="stat-top">{t('Jumla ya akiba','Total savings')}<span className="stat-icon green">T</span></div><strong>{money(totalSavings)}</strong><small>TZS • {t('kutoka Master Data','from Master Data')}</small></article>
   <article className="stat-card"><div className="stat-top">{t('Mikopo iliyotolewa','Loans disbursed')}<span className="stat-icon orange">↗</span></div><strong>{money(totalLoans)}</strong><small>TZS</small></article>
   <article className="stat-card"><div className="stat-top">{t('Wanachama wenye deni','Members with outstanding loans')}<span className="stat-icon blue">▣</span></div><strong>{money(outstanding)}</strong><small>{t('Mikopo ambayo haijalipwa kikamilifu','Loans not yet fully cleared')}</small></article>
  </div>
  <div className="dashboard-chart-grid">
   <section className="panel chart-panel"><div className="panel-heading"><div><h3>{t('Akiba kwa kila kikundi','Savings by group')}</h3><p>{t('Jumla ya akiba ya sasa kwa TZS','Current total savings in TZS')}</p></div><div className="chart-heading-actions"><span className="chart-tag">{groupStats.length} {t('vikundi','groups')}</span>{chartTools}</div></div>
    {groupStats.length? <div className="svg-chart-wrap"><svg className="savings-svg" viewBox={`0 0 ${Math.max(760,groupStats.length*72+50)} 286`} role="img" aria-label="Savings by group chart"><defs><linearGradient id="ecoSavingsGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#43b581"/><stop offset="100%" stopColor="#176b4a"/></linearGradient></defs>{[48,92,136,180,222].map(y=><line key={y} x1="18" y1={y} x2={Math.max(744,groupStats.length*72+20)} y2={y} className="chart-gridline"/>)}<line x1="18" y1="222" x2={Math.max(744,groupStats.length*72+20)} y2="222" className="chart-axis"/>{groupStats.map((g,index)=>{const x=25+index*72;const h=Math.max(3,Number(g.savings||0)/maxGroupSavings*174);return <g key={g.id}><title>{g.group_name}: TZS {money(g.savings)}</title><rect x={x} y={222-h} width="38" height={h} rx="6" className="savings-bar" fill="url(#ecoSavingsGradient)"/><text x={x+19} y={Math.max(18,216-h)} textAnchor="middle" className="bar-value">{(Number(g.savings||0)/1000000).toFixed(1)}m</text><text x={x+19} y="244" textAnchor="end" transform={`rotate(-35 ${x+19} 244)`} className="bar-label">{g.group_name.length>13?g.group_name.slice(0,12)+'…':g.group_name}</text></g>;})}</svg></div>:<div className="empty-state">{t('Hakuna taarifa za vikundi.','No group data available.')}</div>}
   </section>
   <section className="panel chart-panel"><div className="panel-heading"><div><h3>{t('Muundo wa wanachama','Member composition')}</h3><p>{t('Wanawake na wanaume walio hai','Active women and men')}</p></div>{chartTools}</div>
    <div className="gender-chart"><div className="donut-wrap"><svg viewBox="0 0 160 160" role="img" aria-label="Active member gender composition"><circle cx="80" cy="80" r="54" className="donut-track"/><circle cx="80" cy="80" r="54" className="donut-women" strokeDasharray={`${genderTotal?womenCount/(genderTotal)*339.292:0} 339.292`}/><circle cx="80" cy="80" r="54" className="donut-men" strokeDasharray={`${genderTotal?menCount/(genderTotal)*339.292:0} 339.292`} strokeDashoffset={genderTotal?-womenCount/genderTotal*339.292:0}/></svg><div className="donut-total"><strong>{money(genderTotal)}</strong><span>{t('wanachama','members')}</span></div></div><div className="gender-legend"><div><i className="legend-dot women-dot"/><span>{t('Wanawake','Women')}</span><strong>{money(womenCount)}</strong></div><div><i className="legend-dot men-dot"/><span>{t('Wanaume','Men')}</span><strong>{money(menCount)}</strong></div><p>{genderTotal?`${Math.round(womenCount/genderTotal*100)}% ${t('wanawake','women')} • ${Math.round(menCount/genderTotal*100)}% ${t('wanaume','men')}`:t('Hakuna takwimu','No data')}</p></div></div>
   </section>
  </div>
  <section className="panel chart-panel dashboard-trend-panel">
   <div className="panel-heading"><div><h3>{t('Mwenendo wa amana na mikopo','Savings deposits and loans trend')}</h3><p>{t('Miamala halisi yenye tarehe kutoka database • miezi 8 ya mwisho yenye data','Actual dated database records • last 8 months with data')}</p></div><div className="chart-heading-actions"><span className="chart-tag">TZS</span>{chartTools}</div></div>
   {monthlyDashboard.length?<div className="trend-chart-wrap"><svg className="trend-chart" viewBox="0 0 760 250" role="img" aria-label="Monthly deposits and loans trend">
    {[38,82,126,170,214].map(y=><line key={y} x1="54" y1={y} x2="738" y2={y} className="chart-gridline"/>)}
    <polyline points={monthlyDashboard.map((v,i)=>`${66+i*(660/Math.max(1,monthlyDashboard.length-1))},${214-(v.deposits/monthlyDashboardMax)*176}`).join(' ')} className="trend-deposit-line"/>
    <polyline points={monthlyDashboard.map((v,i)=>`${66+i*(660/Math.max(1,monthlyDashboard.length-1))},${214-(v.loans/monthlyDashboardMax)*176}`).join(' ')} className="trend-loan-line"/>
    {monthlyDashboard.map((v,i)=>{const x=66+i*(660/Math.max(1,monthlyDashboard.length-1));const yd=214-(v.deposits/monthlyDashboardMax)*176;const yl=214-(v.loans/monthlyDashboardMax)*176;return <g key={v.month}><circle cx={x} cy={yd} r="4.5" className="trend-deposit-dot"><title>{v.month} deposits: TZS {money(v.deposits)}</title></circle><circle cx={x} cy={yl} r="4.5" className="trend-loan-dot"><title>{v.month} loans: TZS {money(v.loans)}</title></circle><text x={x} y="239" textAnchor="middle" className="trend-month-label">{v.month.slice(2)}</text></g>;})}
   </svg><div className="trend-legend"><span><i className="trend-deposit-key"/>{t('Amana','Deposits')}</span><span><i className="trend-loan-key"/>{t('Mikopo','Loans')}</span></div></div>:<div className="empty-state">{t('Hakuna miamala yenye tarehe ya kutosha kuonyesha mwenendo.','No dated activity is available for a trend chart.')}</div>}
  </section>
  <div className="dashboard-bottom-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h3>{t('Mikopo na marejesho','Loans and repayments')}</h3><p>{t('Marejesho yanahesabiwa kwa formula ya Excel','Repayments calculated using the Excel formula')}</p></div></div><div className="finance-bars"><div className="finance-row"><div><span>{t('Mikopo iliyopokelewa','Loans received')}</span><b>TZS {money(totalLoans)}</b></div><div className="finance-track"><i className="finance-loans" style={{width:'100%'}}/></div></div><div className="finance-row"><div><span>{t('Marejesho yaliyohesabiwa','Calculated repayments')}</span><b>TZS {money(totalPaid)}</b></div><div className="finance-track"><i className="finance-repayments" style={{width:`${totalLoans?Math.min(100,totalPaid/totalLoans*100):0}%`}}/></div></div><div className="finance-footnote">{totalLoans?`${Math.round(totalPaid/totalLoans*100)}% ${t('ya mikopo iliyotolewa','of loans disbursed')}`:t('Hakuna mikopo iliyorekodiwa','No loans recorded')}</div></div></section>
   <section className="panel chart-panel"><div className="panel-heading"><div><h3>{t('Muhtasari wa fedha','Financial snapshot')}</h3><p>{t('Takwimu kutoka Master Data live view','Figures from the Master Data live view')}</p></div></div><div className="quick-finance"><div><span>{t('Marejesho yaliyohesabiwa','Calculated repayments')}</span><strong>TZS {money(totalPaid)}</strong></div><div><span>{t('Salio la wanachama','Combined member balance')}</span><strong>TZS {money(master.reduce((s,r)=>s+Number(r.balance_current||0),0))}</strong></div></div><p className="ec-hint">{t('Salio hili ni hesabu ya kumbukumbu za wanachama; si salio lililothibitishwa na benki.','This is a member-ledger calculation, not a bank-verified balance.')}</p></section></div>
  {uploadedWorkbookStats&&<section className="panel workbook-dashboard-panel"><div className="panel-heading"><div><h3>{t('Muhtasari wa Excel iliyopakiwa','Uploaded Excel workbook snapshot')}</h3><p>{uploadedWorkbookStats.file} • {t('Takwimu za workbook hii; hazijaongezwa tena juu ya database hapa.','Figures from this workbook; not added on top of database totals here.')}</p></div><span className="chart-tag">EXCEL • {uploadedWorkbookStats.groupCount} {t('vikundi','groups')}</span></div><div className="workbook-kpis"><div><span>{t('Wanachama kwenye Excel','Members in Excel')}</span><b>{money(uploadedWorkbookStats.memberCount)}</b></div><div><span>{t('Akiba / Amount Deposited','Savings')}</span><b>TZS {money(uploadedWorkbookStats.savings)}</b></div><div><span>{t('Amount Loaned','Loans')}</span><b>TZS {money(uploadedWorkbookStats.loans)}</b></div><div><span>{t('Miamala ya amana','Deposit records')}</span><b>{money(uploadedWorkbookStats.depositRows)}</b><small>TZS {money(uploadedWorkbookStats.depositTotal)}</small></div><div><span>{t('Rekodi za mikopo','Loan records')}</span><b>{money(uploadedWorkbookStats.loanRows)}</b><small>TZS {money(uploadedWorkbookStats.loanTotal)}</small></div><div><span>{t('Wanawake / Wanaume','Women / Men')}</span><b>{money(uploadedWorkbookStats.women)} / {money(uploadedWorkbookStats.men)}</b></div></div><div className="workbook-group-chart"><div className="workbook-chart-heading"><b>{t('Akiba kwa kikundi kulingana na Excel','Group savings according to Excel')}</b><span>{t('Amount Deposited • TZS','Amount Deposited • TZS')}</span></div>{uploadedWorkbookStats.groups.slice(0,10).map(g=><div className="workbook-group-row" key={g.name}><div><b>{g.name}</b><span>{money(g.members)} {t('wanachama','members')}</span></div><div className="workbook-track"><i style={{width:`${Math.max(1,g.savings/Math.max(1,...uploadedWorkbookStats.groups.map(x=>x.savings))*100)}%`}}/></div><strong>{money(g.savings)}</strong></div>)}</div></section>}
  <section className="panel group-panel"><div className="panel-heading"><div><h3>{t('Muhtasari wa vikundi','Group summary')}</h3><p>{t('Takwimu za wanachama na fedha kwa kila kikundi','Members and financial figures per group')}</p></div><button className="text-btn" onClick={()=>setPage('groups')}>{t('Ona vikundi','View groups')} →</button></div><div className="table-wrap"><table><thead><tr>{[t('Kikundi','Group'),t('Wanachama','Members'),t('Wanawake','Women'),t('Wanaume','Men'),t('Akiba','Savings'),t('Mikopo','Loans'),t('Marejesho','Repayments'),t('Salio','Balance')].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{groupStats.map(g=><tr key={g.id}><td>{g.group_name}</td><td>{g.count}</td><td>{g.women}</td><td>{g.men}</td><td>{money(g.savings)}</td><td>{money(g.loans)}</td><td>{money(g.paid)}</td><td>{money(g.balance)}</td></tr>)}</tbody></table></div></section>
 </>;
 if(page==='groups')return <>{heading('Usimamizi wa vikundi','Group management','Sajili kikundi, fungua jina kuona taarifa zake, na hariri au kifunge kwa sababu.','Register groups, open a group name to view details, edit or close it with a reason.')}<div className="ec-actions"><button className="primary-btn" onClick={()=>{setShowGroupForm(v=>!v);setEditGroup(null);setGroupForm({group_name:'',shehia:'',village:''});setGroupBankForm({bank_name:'',branch:'',account_holder:'',account_number:''})}}>{showGroupForm?t('Funga fomu','Close form'):t('+ Sajili kikundi','+ Register group')}</button></div>{showGroupForm&&<form className="ec-form" onSubmit={saveGroup}><h3>{editGroup?t('Hariri kikundi','Edit group'):t('Fomu ya usajili wa kikundi','Group registration form')}</h3><div className="ec-form-grid">{field(t('Jina la kikundi','Group name'),<input required value={groupForm.group_name} onChange={e=>setGroupForm({...groupForm,group_name:e.target.value})}/>)}{field(t('Shehia','Shehia'),<input value={groupForm.shehia} onChange={e=>setGroupForm({...groupForm,shehia:e.target.value})}/>)}{field(t('Kijiji','Village'),<input value={groupForm.village} onChange={e=>setGroupForm({...groupForm,village:e.target.value})}/>)}</div><h3>{t('Taarifa za benki za kikundi','Group bank details')}</h3><div className="ec-form-grid">{field(t('Jina la benki','Bank name'),<input value={groupBankForm.bank_name} onChange={e=>setGroupBankForm({...groupBankForm,bank_name:e.target.value})}/>)}{field(t('Tawi','Branch'),<input value={groupBankForm.branch} onChange={e=>setGroupBankForm({...groupBankForm,branch:e.target.value})}/>)}{field(t('Jina la mwenye akaunti','Account holder'),<input value={groupBankForm.account_holder} onChange={e=>setGroupBankForm({...groupBankForm,account_holder:e.target.value})}/>)}{field(t('Namba ya akaunti','Account number'),<input value={groupBankForm.account_number} onChange={e=>setGroupBankForm({...groupBankForm,account_number:e.target.value})}/>)}</div><div className="ec-actions"><button className="primary-btn" disabled={!isAdmin||busy}>{t('Hifadhi kikundi','Save group')}</button><button type="button" className="secondary-btn" onClick={()=>{setShowGroupForm(false);setEditGroup(null)}}>{t('Ghairi','Cancel')}</button></div></form>}<div className="table-wrap"><table><thead><tr><th>{t('Kikundi','Group')}</th><th>Shehia</th><th>{t('Kijiji','Village')}</th><th>{t('Wanachama','Members')}</th><th>{t('Hali','Status')}</th><th>{t('Vitendo','Actions')}</th></tr></thead><tbody>{groupStats.map(g=><tr key={g.id}><td><button className="link-button" onClick={()=>setSelectedGroup(g)}>{g.group_name}</button></td><td>{g.shehia||'—'}</td><td>{g.village||'—'}</td><td>{g.count}</td><td>{g.is_active===false?t('Kimefungwa','Closed'):t('Hai','Active')}</td><td><button className="secondary-btn" onClick={()=>{setEditGroup(g.id);setGroupForm({group_name:g.group_name,shehia:g.shehia||'',village:g.village||''});setShowGroupForm(true)}}>{t('Hariri','Edit')}</button> <button className="danger-btn" disabled={!isAdmin||g.is_active===false} onClick={()=>archiveGroup(g)}>{t('Funga','Close')}</button></td></tr>)}</tbody></table></div>{selectedGroup&&<section className="panel"><div className="panel-heading"><div><h3>{selectedGroup.group_name}</h3><p>{selectedGroup.shehia||'—'} • {selectedGroup.village||'—'}</p></div><button className="secondary-btn" onClick={()=>setSelectedGroup(null)}>{t('Funga taarifa','Close details')}</button></div><div className="stats-grid"><article className="stat-card"><span>{t('Wanachama','Members')}</span><strong>{selectedGroup.count}</strong></article><article className="stat-card"><span>{t('Wanawake','Women')}</span><strong>{selectedGroup.women}</strong></article><article className="stat-card"><span>{t('Wanaume','Men')}</span><strong>{selectedGroup.men}</strong></article><article className="stat-card"><span>{t('Akiba (TZS)','Savings (TZS)')}</span><strong>{money(selectedGroup.savings)}</strong></article></div><h3>{t('Taarifa za akaunti za benki','Bank account details')}</h3>{bankAccounts.filter(a=>a.group_id===selectedGroup.id).map(a=><p key={a.id}>{a.bank_name} • {a.branch||'—'} • {a.account_holder} • {a.account_number||'—'}</p>)}<h3>{t('Wanachama wa kikundi hiki','Members in this group')}</h3><div className="table-wrap"><table><thead><tr><th>ID</th><th>{t('Jina','Name')}</th><th>{t('Jinsia','Gender')}</th><th>{t('Hali','Status')}</th></tr></thead><tbody>{members.filter(m=>m.group_id===selectedGroup.id&&m.registration_status==='ACTIVE').map(m=><tr key={m.id}><td>{m.member_code}</td><td><button className="link-button" onClick={()=>{setSelectedMember(m);setPage('members')}}>{m.full_name}</button></td><td>{m.gender}</td><td>{m.registration_status}</td></tr>)}</tbody></table></div></section>}</>;
 if(page==='members')return <>{heading('Wanachama — muhtasari wa wanachama','Members — member overview','Muhtasari wa wanachama wa vikundi vyote vinavyoonekana kwenye akaunti, kisha tafuta au fungua rekodi ya mwanachama.','Overview of members across all groups visible to this account, then search or open an individual member record.')}<section className="panel users-overview-panel"><div className="panel-heading"><div><h3>{t('Muhtasari kwa kikundi','Group summary')}</h3><p>{t('Idadi ya wanachama na takwimu za fedha kwa kila kikundi','Member counts and financial figures by group')}</p></div></div><div className="table-wrap"><table><thead><tr><th>{t('Kikundi','Group')}</th><th>{t('Wanachama','Members')}</th><th>{t('Wanawake','Women')}</th><th>{t('Wanaume','Men')}</th><th>{t('Akiba (TZS)','Savings (TZS)')}</th><th>{t('Mikopo (TZS)','Loans (TZS)')}</th><th>{t('Marejesho (TZS)','Repayments (TZS)')}</th></tr></thead><tbody>{groupStats.map(g=><tr key={g.id}><td><button className="link-button" onClick={()=>setGroupFilter(g.id)}>{g.group_name}</button></td><td>{g.count}</td><td>{g.women}</td><td>{g.men}</td><td>{money(g.savings)}</td><td>{money(g.loans)}</td><td>{money(g.paid)}</td></tr>)}</tbody></table></div></section><div className="ec-actions"><button className="primary-btn" onClick={()=>{setShowMemberForm(v=>!v);setEditMember(null);setMemberForm({full_name:'',gender:'F',education_level:'',primary_livelihood:'',village:'',group_id:'',opening_initial_savings_tzs:'0',opening_total_savings_tzs:'0'})}}>{showMemberForm?t('Funga fomu','Close form'):t('+ Sajili mwanachama','+ Register member')}</button></div>{showMemberForm&&<form className="ec-form" onSubmit={saveMember}><h3>{editMember?t('Hariri mwanachama','Edit member'):t('Fomu ya usajili wa mwanachama','Member registration form')}</h3><div className="ec-form-grid">{field(t('Jina kamili','Full name'),<input required value={memberForm.full_name} onChange={e=>setMemberForm({...memberForm,full_name:e.target.value})}/>)}{field(t('Jinsia','Gender'),<select value={memberForm.gender} onChange={e=>setMemberForm({...memberForm,gender:e.target.value})}><option value="F">F</option><option value="M">M</option></select>)}{field(t('Kikundi','Group'),<select required value={memberForm.group_id} onChange={e=>setMemberForm({...memberForm,group_id:e.target.value})}><option value="">{t('Chagua kikundi','Select group')}</option>{accessibleGroups.filter(g=>g.is_active!==false).map(g=><option key={g.id} value={g.id}>{g.group_name}</option>)}</select>)}{field(t('Kijiji','Village'),<input value={memberForm.village} onChange={e=>setMemberForm({...memberForm,village:e.target.value})}/>)}{field(t('Elimu','Education'),<input value={memberForm.education_level} onChange={e=>setMemberForm({...memberForm,education_level:e.target.value})}/>)}{field(t('Shughuli kuu','Main livelihood'),<input value={memberForm.primary_livelihood} onChange={e=>setMemberForm({...memberForm,primary_livelihood:e.target.value})}/>)}{field(t('Akiba ya mwanzo','Opening initial savings'),<input type="number" min="0" value={memberForm.opening_initial_savings_tzs} onChange={e=>setMemberForm({...memberForm,opening_initial_savings_tzs:e.target.value})}/>)}{field(t('Jumla ya akiba ya mwanzo (Excel snapshot)','Opening total savings (Excel snapshot)'),<input type="number" min="0" value={memberForm.opening_total_savings_tzs} onChange={e=>setMemberForm({...memberForm,opening_total_savings_tzs:e.target.value})}/>)}</div><div className="ec-actions"><button className="primary-btn" disabled={busy}>{t('Hifadhi mwanachama','Save member')}</button><button type="button" className="secondary-btn" onClick={()=>{setShowMemberForm(false);setEditMember(null)}}>{t('Ghairi','Cancel')}</button></div></form>}<div className="ec-filter-row"><label>{t('Kikundi','Group')}<select value={groupFilter} onChange={e=>setGroupFilter(e.target.value)}><option value="ALL">{t('Vikundi vyote','All groups')}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.group_name}</option>)}</select></label><input className="search-input" placeholder={t('Tafuta ID au jina','Search ID or name')} value={search} onChange={e=>setSearch(e.target.value)}/><button className="secondary-btn" onClick={()=>csv(filteredMembers,'ECO_CONNECT_members.csv')}>{t('Pakua CSV','Download CSV')}</button></div><div className="table-wrap"><table><thead><tr><th>ID</th><th>{t('Jina','Name')}</th><th>{t('Jinsia','Gender')}</th><th>{t('Kikundi','Group')}</th><th>{t('Akiba sasa','Current savings')}</th><th>{t('Hali ya mkopo','Loan status')}</th><th>{t('Vitendo','Actions')}</th></tr></thead><tbody>{filteredMembers.map(m=>{const live=master.find(x=>x.id===m.id);return <tr key={m.id}><td>{m.member_code}</td><td><button className="link-button" onClick={()=>setSelectedMember(m)}>{m.full_name}</button></td><td>{m.gender}</td><td>{groupName(m.group_id)}</td><td>{money(live?.total_savings_current)}</td><td>{live?.loan_status_current||'No Loan'}</td><td><button className="secondary-btn" onClick={()=>{setSelectedMember(m);setEditMember(m.id);setMemberForm({full_name:m.full_name,gender:m.gender||'F',education_level:m.education_level||'',primary_livelihood:m.primary_livelihood||'',village:m.village||'',group_id:m.group_id,opening_initial_savings_tzs:String(m.opening_initial_savings_tzs||0),opening_total_savings_tzs:String(m.opening_total_savings_tzs||0)});setShowMemberForm(true)}}>{t('Hariri','Edit')}</button> <button className="danger-btn" disabled={!isAdmin} onClick={()=>archiveMember(m)}>{t('Futa / Sitisha','Remove')}</button></td></tr>})}</tbody></table></div>{selectedMember&&(()=>{const live=master.find(x=>x.id===selectedMember.id);return <section className="panel"><div className="panel-heading"><div><h3>{selectedMember.full_name}</h3><p>{selectedMember.member_code} • {groupName(selectedMember.group_id)}</p></div><button className="secondary-btn" onClick={()=>setSelectedMember(null)}>{t('Funga taarifa','Close details')}</button></div><div className="stats-grid"><article className="stat-card"><span>{t('Akiba ya sasa','Current savings')}</span><strong>{money(live?.total_savings_current)} TZS</strong></article><article className="stat-card"><span>{t('Mikopo iliyopokelewa','Loans received')}</span><strong>{money(live?.total_loan_received_current)} TZS</strong></article><article className="stat-card"><span>{t('Marejesho','Repayments')}</span><strong>{money(live?.total_loan_paid_workbook_compatible)} TZS</strong></article><article className="stat-card"><span>{t('Salio','Balance')}</span><strong>{money(live?.balance_current)} TZS</strong></article></div><div className="ec-form-grid"><p><b>{t('Jinsia','Gender')}:</b> {selectedMember.gender}</p><p><b>{t('Elimu','Education')}:</b> {selectedMember.education_level||'—'}</p><p><b>{t('Shughuli','Livelihood')}:</b> {selectedMember.primary_livelihood||'—'}</p><p><b>{t('Kijiji','Village')}:</b> {selectedMember.village||'—'}</p><p><b>{t('Tarehe ya usajili','Registration date')}:</b> {selectedMember.registered_at||'—'}</p><p><b>{t('Hali ya usajili','Registration status')}:</b> {selectedMember.registration_status}</p><p><b>{t('Hali ya mkopo','Loan status')}:</b> {live?.loan_status_current||'No Loan'}</p><p><b>{t('Tathmini ya marejesho','Repayment evaluation')}:</b> {live?.repayment_evaluation_current||live?.repayment_evaluation||'—'}</p></div><h3>{t('Historia ya miamala','Transaction history')}</h3>{showTable(transactions.filter(x=>x.member_id===selectedMember.id),[['transaction_date',t('Tarehe','Date')],['deposit_type',t('Aina','Type')],['amount_tzs','TZS'],['transaction_id','Reference']],'ECO_CONNECT_member_transactions.csv')}<h3>{t('Historia ya mikopo','Loan history')}</h3>{showTable(loans.filter(x=>x.member_id===selectedMember.id),[['loan_date',t('Tarehe','Date')],['loan_received_tzs','TZS'],['loan_circle','Cycle'],['transaction_id','Reference']],'ECO_CONNECT_member_loans.csv')}</section>})()}</>;
 if(page==='transactions')return <>{heading('Deposits na marejesho','Deposits & repayments','Chagua ID ya mwanachama; taarifa zake zitajazwa moja kwa moja.','Select a member ID; their details will populate automatically.')}<form className="ec-form" onSubmit={saveTransaction}><h3>{t('Rekodi muamala','Record transaction')}</h3><div className="ec-form-grid">{field('Member ID',<select required value={txForm.member_id} onChange={e=>setTxForm({...txForm,member_id:e.target.value})}><option value="">{t('Chagua ID','Select ID')}</option>{visibleMembers.map(m=><option key={m.id} value={m.id}>{m.member_code} — {m.full_name}</option>)}</select>)}{field(t('Jina','Name'),<input readOnly value={chosenMember?.full_name||''}/>)}{field(t('Kikundi','Group'),<input readOnly value={chosenMember?groupName(chosenMember.group_id):''}/>)}{field(t('Aina ya muamala','Transaction type'),<select value={txForm.deposit_type} onChange={e=>setTxForm({...txForm,deposit_type:e.target.value})}><option>CASH DEPOSIT</option><option>LOAN REPAYMENT</option></select>)}{field(t('Kiasi (TZS)','Amount (TZS)'),<input type="number" min="1" required value={txForm.amount_tzs} onChange={e=>setTxForm({...txForm,amount_tzs:e.target.value})}/>)}{field(t('Tarehe','Date'),<input type="date" inputMode="none" onKeyDown={e=>e.preventDefault()} onPaste={e=>e.preventDefault()} onDrop={e=>e.preventDefault()} title={t('Chagua tarehe kwenye kalenda','Choose a date from the calendar')} required value={txForm.transaction_date} onChange={e=>setTxForm({...txForm,transaction_date:e.target.value})}/>)}{field(t('Namba ya simu (kwa SMS tu)','Phone (SMS only)'),<input value={txForm.phone_number} onChange={e=>setTxForm({...txForm,phone_number:e.target.value})}/> )}</div><label className="ec-check"><input type="checkbox" checked={txForm.consent} onChange={e=>setTxForm({...txForm,consent:e.target.checked})}/>{t('Mwanachama amekubali kupokea SMS','Member consented to SMS')}</label><button className="primary-btn" disabled={busy}>{t('Hifadhi muamala','Save transaction')}</button></form>{showTable(shownTx,[['transaction_id','Transaction ID'],['transaction_date',t('Tarehe','Date')],['member_id','Member'],['deposit_type',t('Aina','Type')],['amount_tzs','TZS'],['group_id',t('Kikundi','Group')]],'ECO_CONNECT_transactions.csv')}</>;
 if(page==='loans')return <>{heading('Mikopo','Loans','Mzunguko wa kawaida ni miezi sita; mkopo mpya baada ya kulipa deni la sasa.','Standard cycle is six months; new loan after clearing current debt.')}<form className="ec-form" onSubmit={saveLoan}><h3>{t('Rekodi utoaji wa mkopo','Record loan disbursement')}</h3><div className="ec-form-grid">{field('Member ID',<select required value={loanForm.member_id} onChange={e=>setLoanForm({...loanForm,member_id:e.target.value})}><option value="">{t('Chagua ID','Select ID')}</option>{visibleMembers.map(m=><option key={m.id} value={m.id}>{m.member_code} — {m.full_name}</option>)}</select>)}{field(t('Jina','Name'),<input readOnly value={loanMember?.full_name||''}/>)}{field(t('Hali ya sasa','Current loan status'),<input readOnly value={loanMember?master.find(x=>x.id===loanMember.id)?.loan_status_current||'No Loan':''}/>)}{field(t('Kiasi (TZS)','Amount (TZS)'),<input type="number" min="1" required value={loanForm.loan_received_tzs} onChange={e=>setLoanForm({...loanForm,loan_received_tzs:e.target.value})}/>)}{field(t('Tarehe ya mkopo','Loan date'),<input type="date" inputMode="none" onKeyDown={e=>e.preventDefault()} onPaste={e=>e.preventDefault()} onDrop={e=>e.preventDefault()} title={t('Chagua tarehe kwenye kalenda','Choose a date from the calendar')} required value={loanForm.loan_date} onChange={e=>setLoanForm({...loanForm,loan_date:e.target.value})}/>)}{field(t('Mzunguko','Loan cycle'),<select value={loanForm.loan_circle} onChange={e=>setLoanForm({...loanForm,loan_circle:e.target.value})}><option value="CYCLE 1">CYCLE 1</option><option value="CYCLE 2">CYCLE 2</option><option value="CYCLE 3">CYCLE 3</option></select>)}{field(t('Simu (SMS tu)','Phone (SMS only)'),<input value={loanForm.phone_number} onChange={e=>setLoanForm({...loanForm,phone_number:e.target.value})}/>)}</div><label className="ec-check"><input type="checkbox" checked={loanForm.consent} onChange={e=>setLoanForm({...loanForm,consent:e.target.checked})}/>{t('Ruhusa ya SMS ipo','SMS consent confirmed')}</label><button className="primary-btn" disabled={busy}>{t('Hifadhi mkopo','Save loan')}</button></form>{showTable(loans,[['transaction_id','Transaction ID'],['loan_date',t('Tarehe','Date')],['member_id','Member'],['loan_received_tzs','TZS'],['loan_circle',t('Mzunguko','Cycle')]],'ECO_CONNECT_loans.csv')}</>;
 if(page==='applications')return <>{heading('Maombi ya mikopo','Loan applications','Pakia fomu iliyosainiwa na business plan. Approval ina hatua sita.','Upload signed application and business plan. Six approval stages.')}<div className="ec-actions"><button className="primary-btn" onClick={()=>setShowApplicationForm(v=>!v)}>{showApplicationForm?t('Funga fomu','Close form'):t('+ Omba mkopo','+ New loan application')}</button></div>{showApplicationForm&&<form className="ec-form" onSubmit={submitApplication}><h3>{t('Wasilisha ombi jipya','Submit new application')}</h3><div className="ec-form-grid">{field(t('Mwanachama','Member'),<select required value={appForm.member_id} onChange={e=>setAppForm({...appForm,member_id:e.target.value})}><option value="">{t('Chagua mwanachama','Select member')}</option>{visibleMembers.map(m=><option key={m.id} value={m.id}>{m.member_code} — {m.full_name}</option>)}</select>)}{field(t('Kiasi kinachoombwa (TZS)','Requested amount (TZS)'),<input type="number" min="1" required value={appForm.requested_amount_tzs} onChange={e=>setAppForm({...appForm,requested_amount_tzs:e.target.value})}/>)}{field(t('Fomu ya mkopo iliyosainiwa','Signed loan application form'),<input type="file" accept=".pdf,.jpg,.jpeg,.png" required onChange={e=>setAppFile(e.target.files?.[0]||null)}/>)}{field('Business plan',<input type="file" accept=".pdf,.doc,.docx" required onChange={e=>setPlanFile(e.target.files?.[0]||null)}/>)}{field(t('Shahidi 1 - jina','Witness 1 - name'),<input value={appForm.witness1_name} onChange={e=>setAppForm({...appForm,witness1_name:e.target.value})}/>)}{field(t('Shahidi 1 - simu','Witness 1 - phone'),<input value={appForm.witness1_phone} onChange={e=>setAppForm({...appForm,witness1_phone:e.target.value})}/>)}{field(t('Shahidi 2 - jina','Witness 2 - name'),<input value={appForm.witness2_name} onChange={e=>setAppForm({...appForm,witness2_name:e.target.value})}/>)}{field(t('Shahidi 2 - simu','Witness 2 - phone'),<input value={appForm.witness2_phone} onChange={e=>setAppForm({...appForm,witness2_phone:e.target.value})}/>)}</div><p className="ec-hint">{t('Taarifa za mashahidi zinaonyeshwa kwenye fomu; SQL V6 haina columns za kuzihifadhi. Hazitapotezwa kimyakimya wala kudaiwa zimehifadhiwa. Inahitaji kuongeza witness_details kwenye database.','Witness fields are displayed on the form; SQL V6 has no columns to persist them. They are not silently discarded or reported as saved. Add witness_details to the database first.')}</p><button className="primary-btn" disabled={busy}>{t('Wasilisha ombi','Submit application')}</button></form>}<div className="table-wrap"><table><thead><tr><th>Ref</th><th>{t('Mwanachama','Member')}</th><th>{t('Kiasi','Amount')}</th><th>{t('Hali','Status')}</th><th>{t('Approval','Approval')}</th></tr></thead><tbody>{applications.map(a=><tr key={a.id}><td>{a.application_ref}</td><td>{member(a.member_id)?.full_name||a.member_id}</td><td>{money(a.requested_amount_tzs)}</td><td>{a.status}</td><td><div className="stage-list">{STAGES.map(s=>{const row=approvals.find(x=>x.application_id===a.id&&x.approval_stage===s);return <div key={s}><span>{STAGE_LABEL[s]}</span><b>{row?.decision||'PENDING'}</b>{canActOnStage(a,s)&&<><button className="secondary-btn" onClick={()=>decide(a,s,'APPROVED')}>{t('Kubali','Approve')}</button><button className="danger-btn" onClick={()=>decide(a,s,'REJECTED')}>{t('Kataa','Reject')}</button></>}</div>})}</div></td></tr>)}</tbody></table></div></>;
 if(page==='sms')return <>{heading('Ujumbe wa SMS','SMS messages','Namba za simu zinahifadhiwa kwenye HE-CONNECT pekee.','Phone numbers are stored in HE-CONNECT only.')}<form className="ec-form" onSubmit={queueSms}><h3>{t('Tengeneza SMS','Compose SMS')}</h3><div className="ec-form-grid">{field(t('Kikundi (au mwanachama)','Group (or member)'),<select value={smsForm.group_id} onChange={e=>setSmsForm({...smsForm,group_id:e.target.value})}><option value="">{t('Chagua kikundi','Select group')}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.group_name}</option>)}</select>)}{field(t('Mwanachama (hiari)','Member (optional)'),<select value={smsForm.member_id} onChange={e=>setSmsForm({...smsForm,member_id:e.target.value})}><option value="">—</option>{visibleMembers.map(m=><option key={m.id} value={m.id}>{m.member_code} — {m.full_name}</option>)}</select>)}{field(t('Namba ya simu','Phone number'),<input required value={smsForm.phone_number} onChange={e=>setSmsForm({...smsForm,phone_number:e.target.value})}/>)}{field(t('Aina ya SMS','SMS type'),<select value={smsForm.sms_type} onChange={e=>setSmsForm({...smsForm,sms_type:e.target.value})}><option>GENERAL</option><option>PAYMENT_REMINDER</option><option>TRANSACTION_CONFIRMATION</option><option>LOAN_DISBURSEMENT</option></select>)}{field(t('Ratiba (hiari)','Schedule (optional)'),<input type="datetime-local" value={smsForm.scheduled_at} onChange={e=>setSmsForm({...smsForm,scheduled_at:e.target.value})}/>)}{field(t('Ujumbe','Message'),<textarea required rows={3} value={smsForm.message_body} onChange={e=>setSmsForm({...smsForm,message_body:e.target.value})}/>)}</div><label className="ec-check"><input type="checkbox" checked={smsForm.consent} onChange={e=>setSmsForm({...smsForm,consent:e.target.checked})}/>{t('Nina uthibitisho wa ridhaa ya kupokea SMS','I have confirmed SMS consent')}</label><button className="primary-btn" disabled={busy}>{t('Weka kwenye foleni','Queue SMS')}</button></form>{showTable(smsRows,[['sms_id','SMS ID'],['phone_number',t('Simu','Phone')],['sms_type',t('Aina','Type')],['sms_status',t('Hali','Status')],['scheduled_at',t('Ratiba','Schedule')]],'ECO_CONNECT_sms.csv')}<p className="ec-hint">{t('Queued haimaanishi imetumwa. SMS gateway/Edge Function bado inahitajika.','Queued does not mean sent. An SMS gateway/Edge Function is still required.')}</p></>;
 if(page==='bank')return <>{heading('Usajili wa akaunti za benki','Bank account registration','Sajili akaunti ya benki ya kila kikundi na hakiki taarifa zake.','Register each group bank account and review its details.')}<form className="ec-form" onSubmit={saveBankAccount}><h3>{t('Sajili akaunti ya benki','Register bank account')}</h3><div className="ec-form-grid">{field(t('Kikundi','Group'),<select required value={bankForm.group_id} onChange={e=>setBankForm({...bankForm,group_id:e.target.value})}><option value="">—</option>{groups.map(g=><option key={g.id} value={g.id}>{g.group_name}</option>)}</select>)}{field(t('Benki','Bank'),<input required value={bankForm.bank_name} onChange={e=>setBankForm({...bankForm,bank_name:e.target.value})}/>)}{field(t('Tawi','Branch'),<input value={bankForm.branch} onChange={e=>setBankForm({...bankForm,branch:e.target.value})}/>)}{field(t('Majina ya wenye akaunti / wasaini','Account holders / signatories'),<input required value={bankForm.account_holder} onChange={e=>setBankForm({...bankForm,account_holder:e.target.value})}/>)}{field(t('Namba ya akaunti','Account number'),<input value={bankForm.account_number} onChange={e=>setBankForm({...bankForm,account_number:e.target.value})}/>)}</div><button className="primary-btn" disabled={!isAdmin||busy}>{t('Hifadhi akaunti','Save account')}</button></form>{showTable(bankAccounts.map(a=>({...a,group_name:groupName(a.group_id)})),[['group_name',t('Kikundi','Group')],['bank_name',t('Benki','Bank')],['branch',t('Tawi','Branch')],['account_holder',t('Wasaini','Signatories')],['account_number',t('Namba ya akaunti','Account number')]],'ECO_CONNECT_bank_accounts.csv')}</>;
 if(page==='bank-transactions')return <>{heading('Miamala ya benki','Bank transactions','Rekodi na fuatilia fedha zilizoingia au kutoka kwenye akaunti za vikundi.','Record and track money entering or leaving group bank accounts.')}<form className="ec-form" onSubmit={saveBankTx}><h3>{t('Rekodi muamala wa benki','Record bank transaction')}</h3><div className="ec-form-grid">{field(t('Akaunti','Account'),<select required value={bankTxForm.bank_account_id} onChange={e=>setBankTxForm({...bankTxForm,bank_account_id:e.target.value})}><option value="">—</option>{bankAccounts.map(a=><option key={a.id} value={a.id}>{a.bank_name} — {groupName(a.group_id)} ({a.account_number||'—'})</option>)}</select>)}{field(t('Tarehe','Date'),<input type="date" inputMode="none" onKeyDown={e=>e.preventDefault()} onPaste={e=>e.preventDefault()} onDrop={e=>e.preventDefault()} title={t('Chagua tarehe kwenye kalenda','Choose a date from the calendar')} required value={bankTxForm.transaction_date} onChange={e=>setBankTxForm({...bankTxForm,transaction_date:e.target.value})}/>)}{field(t('Aina','Type'),<select value={bankTxForm.transaction_type} onChange={e=>setBankTxForm({...bankTxForm,transaction_type:e.target.value})}><option value="CREDIT">Deposit / Credit</option><option value="DEBIT">Withdraw / Debit</option><option value="ADJUSTMENT">Adjustment</option></select>)}{field(t('Kiasi (TZS)','Amount (TZS)'),<input type="number" min="1" required value={bankTxForm.amount_tzs} onChange={e=>setBankTxForm({...bankTxForm,amount_tzs:e.target.value})}/>)}{field('Reference',<input value={bankTxForm.reference} onChange={e=>setBankTxForm({...bankTxForm,reference:e.target.value})}/>)}{field(t('Maelezo / aliyefanya muamala','Description / conducted by'),<input value={bankTxForm.description} onChange={e=>setBankTxForm({...bankTxForm,description:e.target.value})}/>)}</div><button className="primary-btn" disabled={busy}>{t('Hifadhi muamala','Save transaction')}</button></form>{showTable(bankRows.map(r=>({...r,account_label:bankAccounts.find(a=>a.id===r.bank_account_id)?.bank_name||'—',group_label:groupName(bankAccounts.find(a=>a.id===r.bank_account_id)?.group_id||'')})),[['transaction_date',t('Tarehe','Date')],['account_label',t('Benki','Bank')],['group_label',t('Kikundi','Group')],['transaction_type',t('Aina','Type')],['amount_tzs','TZS'],['reference','Reference'],['description',t('Maelezo','Description')]],'ECO_CONNECT_bank_transactions.csv')}</>;
 if(page==='ai-analyst')return <>{heading('AI VSLA Data Analyst','AI VSLA Data Analyst','Chambua taarifa za Hisa Eco kwa Kiswahili au Kiingereza, au pakia Excel workbook nyingine.','Analyze Hisa Eco information in Swahili or English, or upload another Excel workbook.')}<section className="panel ai-analyst-panel"><div className="ai-welcome"><div className="ai-orb">✧</div><div><h3>{t('Msaidizi wako wa uchambuzi wa data','Your data analysis assistant')}</h3><p>{t('Uliza swali kuhusu akiba, mikopo, marejesho, wanachama au utendaji wa vikundi. AI itatumia takwimu zinazoruhusiwa na akaunti yako.','Ask about savings, loans, repayments, members or group performance. AI uses data permitted to your account.')}</p></div></div><div className="ai-source-card"><b>{t('Chanzo cha data','Data source')}</b><span>{t('ECO CONNECT database • takwimu zilizojumlishwa','ECO CONNECT database • aggregated figures')}</span><small>{t('Taarifa binafsi za wanachama na namba za akaunti hazitumwi kwa AI.','Member personal details and account numbers are not sent to AI.')}</small></div><div className="ai-prompt-grid">{[t('Linganisha vikundi kwa akiba, mikopo na marejesho; panga kuanzia bora.','Rank groups by savings, loans and repayments.'),t('Chambua mwenendo wa amana na mikopo kwa mwezi.','Analyze monthly deposit and loan trends.'),t('Tambua viashiria vya hatari na mapendekezo ya hatua.','Identify risk indicators and recommended actions.'),t('Andaa ripoti ya menejimenti yenye matokeo na changamoto.','Prepare a management report with findings and risks.')].map(q=><button type="button" className="ai-suggestion" key={q} onClick={()=>setAiQuestion(q)}>{q}<span>↗</span></button>)}</div><label className="ai-upload"><span>＋</span><span><b>{t('Pakia Excel kwa uchambuzi wa ziada','Upload Excel for additional analysis')}</b><small>{aiWorkbookName||t('Chagua .xlsx workbook yoyote','Choose any .xlsx workbook')}</small></span><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>void handleAIWorkbook(e.target.files?.[0])}/></label>{aiWorkbookContext&&<div className="notice ok ai-workbook-ready"><b>{t('Excel imeandaliwa kwa uchambuzi','Workbook ready for analysis')}</b><span>{aiWorkbookName} · {aiWorkbookContext.sheets.length} {t('sheets','sheets')} · {aiWorkbookContext.sheets.reduce((n:any,x:any)=>n+Number(x.rowCount||0),0)} {t('mistari ya data','data rows')}</span><small>{t('Sampuli za uchambuzi zimeondoa taarifa nyeti kama majina, simu na namba za akaunti.','Analysis samples exclude sensitive details such as names, phone numbers and account numbers.')}</small></div>}<div className="ai-composer"><textarea value={aiQuestion} onChange={e=>setAiQuestion(e.target.value)} rows={3} placeholder={t('Andika swali lako hapa...','Type your analysis question here...')}/><button className="primary-btn" disabled={aiBusy||!aiQuestion.trim()} onClick={()=>void askAI(aiQuestion)}>{aiBusy?t('Inachambua...','Analyzing...'):'✧ '+t('Chambua data','Analyze data')}</button></div>{aiError&&<p className="notice error">{aiError}</p>}{aiAnswer&&<div className="ai-answer"><div className="ai-answer-title"><b>{t('Matokeo ya uchambuzi','Analysis results')}</b><button className="secondary-btn" onClick={()=>{void navigator.clipboard?.writeText(aiAnswer);}}> {t('Nakili jibu','Copy answer')}</button></div><div className="ai-answer-body" aria-live="polite">{aiAnswer}</div><div className="ai-live-visuals"><div className="panel-heading"><div><h3>{t('Vielelezo vya takwimu za sasa','Current data visuals')}</h3><p>{t('Vimetokana na database ya ECO CONNECT, si makadirio ya AI.','Generated from the ECO CONNECT database, not AI estimates.')}</p></div></div><div className="ai-live-grid"><section><b>{t('Vikundi vinavyoongoza kwa akiba','Groups ranked by savings')}</b>{groupStats.slice().sort((a,b)=>Number(b.savings||0)-Number(a.savings||0)).slice(0,6).map(g=>{const max=Math.max(1,...groupStats.map(x=>Number(x.savings||0)));return <div className="ai-live-bar" key={g.id}><div><span>{g.group_name}</span><strong>{money(g.savings)} TZS</strong></div><i><em style={{width:`${Math.max(1,Number(g.savings||0)/max*100)}%`}}/></i></div>})}</section><section><b>{t('Mwenendo wa amana na mikopo','Deposits and loans trend')}</b>{monthlyDashboard.length?<div className="ai-live-months">{monthlyDashboard.map(m=><div key={m.month}><span>{m.month.slice(2)}</span><i title={`Deposits ${money(m.deposits)}`}><em style={{height:`${Math.max(2,m.deposits/monthlyDashboardMax*100)}%`}}/></i><i title={`Loans ${money(m.loans)}`}><em style={{height:`${Math.max(2,m.loans/monthlyDashboardMax*100)}%`}}/></i></div>)}</div>:<p className="ec-hint">{t('Hakuna miamala yenye tarehe ya kuonyesha.','No dated transactions to chart.')}</p>}</section></div><small className="ec-hint">{t('Chanzo: database ya sasa • ','Source: current database • ')}{new Date().toLocaleString()}</small></div></div>}</section>{aiHistory.length>0&&<section className="panel"><h3>{t('Uchambuzi wa hivi karibuni','Recent analyses')}</h3>{aiHistory.map((item,i)=><div className="ai-history-item" key={i}><b>{item.question}</b><p>{item.answer.slice(0,240)}{item.answer.length>240?'…':''}</p></div>)}</section>}<p className="ec-hint">{t('AI hutoa uchambuzi wa kusaidia maamuzi; hakiki hesabu muhimu dhidi ya rekodi rasmi kabla ya kuchukua hatua.','AI provides decision support; verify important calculations against official records before acting.')}</p></>;
 if(page==='reports')return <>{heading('Ripoti na uchambuzi wa utendaji','Reports & performance analytics','Ripoti za sasa za fedha pamoja na miamala ndani ya kipindi ulichochagua. Tumia Chapisha kuhifadhi kama PDF.','Current financial snapshot plus transactions within the selected period. Use Print to save as PDF.')}<div className="ec-filter-row"><label>{t('Kikundi','Group')}<select value={groupFilter} onChange={e=>setGroupFilter(e.target.value)}><option value="ALL">{t('Vikundi vyote','All groups')}</option>{accessibleGroups.map(g=><option key={g.id} value={g.id}>{g.group_name}</option>)}</select></label><label>{t('Aina ya ripoti','Report type')}<select value={reportType} onChange={e=>setReportType(e.target.value as any)}><option value="overview">{t('Muhtasari wa fedha','Financial overview')}</option><option value="members">{t('Wanachama / Users','Members / Users')}</option><option value="deposits">{t('Deposits / Amana','Deposits')}</option><option value="loans">{t('Mikopo','Loans')}</option><option value="bank">{t('Miamala ya benki','Bank transactions')}</option></select></label><label>{t('Kuanzia','From')}<input type="date" inputMode="none" onKeyDown={e=>e.preventDefault()} onPaste={e=>e.preventDefault()} onDrop={e=>e.preventDefault()} title={t('Chagua tarehe kwenye kalenda','Choose a date from the calendar')} value={fromDate} onChange={e=>setFromDate(e.target.value)}/></label><label>{t('Mpaka','To')}<input type="date" inputMode="none" onKeyDown={e=>e.preventDefault()} onPaste={e=>e.preventDefault()} onDrop={e=>e.preventDefault()} title={t('Chagua tarehe kwenye kalenda','Choose a date from the calendar')} value={toDate} onChange={e=>setToDate(e.target.value)}/></label><button className="secondary-btn" onClick={()=>{setGroupFilter('ALL');setFromDate('');setToDate('');setReportType('overview');}}>{t('Ondoa vichujio','Clear filters')}</button></div>{reportType==='members'&&<section className="panel report-table-panel"><div className="panel-heading"><div><h3>{t('Orodha ya wanachama','Member register')}</h3><p>{reportMembers.length} {t('wanachama hai katika chaguo hili','active members in this selection')}</p></div><button className="secondary-btn" onClick={()=>csv(reportMembers.map(m=>({...m,group_name:groupName(m.group_id)})),'ECO_CONNECT_Users_Report.csv')}>{t('Pakua CSV','Export CSV')}</button></div><div className="table-wrap"><table><thead><tr><th>Member ID</th><th>{t('Jina kamili','Full name')}</th><th>{t('Jinsia','Gender')}</th><th>{t('Kijiji','Village')}</th><th>{t('Kikundi','Group')}</th><th>{t('Hali','Status')}</th></tr></thead><tbody>{reportMembers.map(m=><tr key={m.id}><td>{m.member_code}</td><td>{m.full_name}</td><td>{m.gender||'—'}</td><td>{m.village||'—'}</td><td>{groupName(m.group_id)}</td><td>{m.registration_status}</td></tr>)}</tbody></table></div></section>}{reportType==='deposits'&&<section className="panel report-table-panel"><div className="panel-heading"><h3>{t('Ripoti ya amana','Deposits report')}</h3><button className="secondary-btn" onClick={()=>csv(reportTransactions,'ECO_CONNECT_Deposits_Report.csv')}>{t('Pakua CSV','Export CSV')}</button></div>{showTable(reportTransactions,[['transaction_date',t('Tarehe','Date')],['transaction_id','Deposit ID'],['member_id','Member ID'],['deposit_type',t('Aina','Type')],['amount_tzs','TZS'],['group_id',t('Kikundi ID','Group ID')]],'ECO_CONNECT_Deposits_Report.csv')}</section>}{reportType==='loans'&&<section className="panel report-table-panel"><div className="panel-heading"><h3>{t('Ripoti ya mikopo','Loans report')}</h3><button className="secondary-btn" onClick={()=>csv(reportLoans,'ECO_CONNECT_Loans_Report.csv')}>{t('Pakua CSV','Export CSV')}</button></div>{showTable(reportLoans,[['loan_date',t('Tarehe','Date')],['transaction_id','Loan ID'],['member_id','Member ID'],['loan_received_tzs',t('Kiasi (TZS)','Amount (TZS)')],['loan_circle',t('Mzunguko','Cycle')]],'ECO_CONNECT_Loans_Report.csv')}</section>}{reportType==='bank'&&<section className="panel report-table-panel"><div className="panel-heading"><h3>{t('Ripoti ya miamala ya benki','Bank transactions report')}</h3><button className="secondary-btn" onClick={()=>csv(reportBankRows,'ECO_CONNECT_Bank_Report.csv')}>{t('Pakua CSV','Export CSV')}</button></div>{showTable(reportBankRows,[['transaction_date',t('Tarehe','Date')],['bank_account_id',t('Akaunti ID','Account ID')],['transaction_type',t('Aina','Type')],['amount_tzs','TZS'],['reference','Reference'],['description',t('Maelezo','Description')]],'ECO_CONNECT_Bank_Report.csv')}</section>}{reportType==='overview'&&<div className="report-print"><div className="report-title-block"><div><span className="report-kicker">ECO CONNECT • HISA ECO</span><h3>{t('Ripoti ya utendaji wa vikundi','Group performance report')}</h3><p>{groupFilter==='ALL'?t('Vikundi vyote vinavyoonekana kwenye akaunti','All groups visible to this account'):groupName(groupFilter)} · {fromDate||t('Mwanzo','Start')} — {toDate||t('Sasa','Current')}</p></div><span className="report-generated">{new Date().toLocaleDateString()}</span></div><div className="stats-grid report-stats"><article className="stat-card"><span>{t('Akiba ya sasa','Current savings')}</span><strong>{money(reportSavings)}</strong><small>TZS • {t('Master Data snapshot','Master Data snapshot')}</small></article><article className="stat-card"><span>{t('Mikopo ya sasa','Current loans')}</span><strong>{money(reportLoanTotal)}</strong><small>TZS</small></article><article className="stat-card"><span>{t('Marejesho yaliyohesabiwa','Calculated repayments')}</span><strong>{money(reportPaid)}</strong><small>{reportLoanTotal?`${(reportPaid/reportLoanTotal*100).toFixed(1)}% ${t('ya mikopo','of loans')}`:'—'}</small></article><article className="stat-card"><span>{t('Wanachama wenye deni','Members with outstanding loans')}</span><strong>{reportOutstanding}</strong><small>{t('Idadi ya sasa','Current count')}</small></article></div><div className="report-period-strip"><div><span>{t('Amana ndani ya kipindi','Deposits in selected period')}</span><b>TZS {money(reportDepositTotal)}</b><small>{reportTransactions.length} {t('miamala','transactions')}</small></div><div><span>{t('Mikopo iliyorekodiwa ndani ya kipindi','Loans recorded in selected period')}</span><b>TZS {money(reportLoanPeriodTotal)}</b><small>{reportLoans.length} {t('rekodi','records')}</small></div><div><span>{t('Vikundi vilivyojumuishwa','Groups included')}</span><b>{reportGroups.length}</b><small>{t('Kwa ruhusa za akaunti','Within account permissions')}</small></div></div><section className="panel report-chart-panel"><div className="panel-heading"><div><h3>{t('Mwenendo wa amana na mikopo kwa mwezi','Monthly deposits and loans trend')}</h3><p>{t('Miamala iliyorekodiwa ndani ya kipindi ulichochagua','Transactions recorded within the selected period')}</p></div></div>{reportMonthlyRows.length?<div className="monthly-report-chart">{reportMonthlyRows.map(([month,v])=><div className="monthly-report-column" key={month}><div className="monthly-report-bars"><i className="monthly-deposit-bar" style={{height:`${Math.max(2,v.deposits/reportMonthlyMax*100)}%`}} title={`Deposits TZS ${money(v.deposits)}`}/><i className="monthly-loan-bar" style={{height:`${Math.max(2,v.loans/reportMonthlyMax*100)}%`}} title={`Loans TZS ${money(v.loans)}`}/></div><small>{month.slice(5)}</small></div>)}</div>:<div className="empty-state">{t('Hakuna miamala yenye tarehe katika kipindi hiki.','No dated transactions in this period.')}</div>}<div className="monthly-chart-legend"><span><i className="monthly-deposit-bar"/> {t('Amana','Deposits')}</span><span><i className="monthly-loan-bar"/> {t('Mikopo','Loans')}</span></div></section><section className="panel report-chart-panel"><div className="panel-heading"><div><h3>{t('Ulinganisho wa akiba kwa kikundi','Savings comparison by group')}</h3><p>{t('Mpangilio kuanzia kikundi chenye akiba kubwa','Ranked from highest to lowest savings')}</p></div></div>{reportGroupStats.length?<div className="report-bars">{reportGroupStats.map((g,i)=>{const pct=reportSavings?Math.max(1,Number(g.savings||0)/Math.max(1,...reportGroupStats.map(x=>Number(x.savings||0)))*100):0;return <div className="report-bar-row" key={g.id}><div className="report-bar-label"><b>{i+1}. {g.group_name}</b><span>TZS {money(g.savings)}</span></div><div className="report-bar-track"><i style={{width:`${pct}%`}}/></div></div>})}</div>:<div className="empty-state">{t('Hakuna data ya vikundi.','No group data available.')}</div>}</section><section className="panel report-table-panel"><div className="panel-heading"><div><h3>{t('Jedwali la utendaji wa vikundi','Group performance table')}</h3><p>{t('Salio ni makadirio ya ledger; si taarifa ya benki iliyothibitishwa.','Balances are ledger estimates, not bank-verified statements.')}</p></div></div><div className="table-wrap"><table><thead><tr><th>#</th><th>{t('Kikundi','Group')}</th><th>{t('Wanachama hai','Active members')}</th><th>{t('Akiba (TZS)','Savings (TZS)')}</th><th>{t('Mikopo (TZS)','Loans (TZS)')}</th><th>{t('Marejesho (TZS)','Repayments (TZS)')}</th><th>{t('Uwiano wa marejesho','Repayment coverage')}</th></tr></thead><tbody>{reportGroupStats.map((g,i)=><tr key={g.id}><td>{i+1}</td><td>{g.group_name}</td><td>{g.count}</td><td>{money(g.savings)}</td><td>{money(g.loans)}</td><td>{money(g.paid)}</td><td>{Number(g.loans)>0?`${(Number(g.paid)/Number(g.loans)*100).toFixed(1)}%`:'—'}</td></tr>)}</tbody></table></div></section></div>}{reportType==='overview'&&<div className="ec-actions report-actions"><button className="primary-btn" onClick={()=>window.print()}>{t('Chapisha / Hifadhi PDF','Print / Save PDF')}</button><button className="secondary-btn" onClick={()=>csv(reportMaster,'ECO_CONNECT_Master_Data.csv')}>{t('Pakua Master Data CSV','Export Master Data CSV')}</button><button className="secondary-btn" onClick={()=>csv(reportTransactions,'ECO_CONNECT_Deposits_Selected_Period.csv')}>{t('Pakua miamala ya akiba','Export savings transactions')}</button><button className="secondary-btn" onClick={()=>csv(reportLoans,'ECO_CONNECT_Loans_Selected_Period.csv')}>{t('Pakua mikopo ya kipindi','Export period loans')}</button></div>}<p className="ec-hint">{t('Tarehe huchuja miamala ya akiba na mikopo pekee. Takwimu za Master Data ni snapshot ya sasa na hazibadilishwi kwa tarehe. Hakiki hesabu muhimu dhidi ya Excel na taarifa za benki.','Dates filter savings transactions and loan register rows only. Master Data figures are the current snapshot and are not date-adjusted. Verify important figures against Excel and bank statements.')}</p></>;
 return <>{heading('Usimamizi wa mfumo','System administration','Wasifu, usajili wa watumiaji na mipangilio ya akaunti.','Profile, user registration and account settings.')}<section className="panel profile-settings-panel"><h3>{t('Wasifu wa mtumiaji','User profile')}</h3><form className="ec-form" onSubmit={saveProfile}><div className="profile-edit-row">{avatarUrl?<img className="profile-preview" src={avatarUrl} alt="Profile"/>:<div className="profile-preview profile-placeholder">{(profile?.display_name||'U').slice(0,1)}</div>}<label className="secondary-btn file-action">{t('Badilisha picha','Change photo')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>void saveMyAvatar(e.target.files?.[0])}/></label></div>{field(t('Jina la kuonyesha','Display name'),<input required value={profileName} onChange={e=>setProfileName(e.target.value)}/>)}{field(t('Namba ya simu','Phone number'),<input value={profilePhone} onChange={e=>setProfilePhone(e.target.value)}/>)}<p>{t('Nafasi','Role')}: {role}</p><p>{t('Barua pepe','Email')}: {session?.user?.email}</p><button className="primary-btn" disabled={busy}>{t('Hifadhi wasifu','Save profile')}</button></form><button className="secondary-btn" onClick={()=>supabase.auth.resetPasswordForEmail(session.user.email)}>{t('Tuma kiungo cha kubadilisha nywila','Send password reset link')}</button></section>{isAdmin&&<section className="panel"><h3>{t('Logo ya mfumo','System logo')}</h3><p className="ec-hint">{t('Pakia logo itakayoonekana kwenye ukurasa wa kuingia na menyu ya mfumo.','Upload the logo shown on the login screen and system navigation.')}</p>{logoUrl&&<img className="system-logo-preview" src={logoUrl} alt="System logo"/>}<div className="ec-actions"><label className="secondary-btn file-action">{t('Pakia / badilisha logo','Upload / replace logo')}<input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={e=>void saveAppLogo(e.target.files?.[0])}/></label></div></section>}{isAdmin&&<section className="panel"><div className="panel-heading"><div><h3>{t('Wasimamizi na watumiaji wa mfumo','System users and managers')}</h3><p>{t('Chagua mtumiaji anasajiliwa kama nani; cheo na kikundi huamua ruhusa.','Choose the user type; role and group determine permissions.')}</p></div><button className="primary-btn" onClick={()=>setShowUserForm(v=>!v)}>{showUserForm?t('Funga','Close'):t('+ Sajili mtumiaji','+ Register user')}</button></div>{showUserForm&&<form className="ec-form" onSubmit={createSystemUser}>
 <div className="ec-form-grid">
  {['GROUP_LEADER','GROUP_SECRETARY','GROUP_TREASURER'].includes(userForm.role)?<>
   {field(t('Chagua mwanachama atakayeshika nafasi hii','Select the member who will hold this role'),<select required value={userForm.member_id} onChange={e=>{const m=members.find(x=>x.id===e.target.value);setUserForm({...userForm,member_id:e.target.value,display_name:m?.full_name||'',group_ids:m?[m.group_id]:[]})}}><option value="">{t('Chagua mwanachama hai','Select active member')}</option>{members.filter(m=>m.registration_status==='ACTIVE').map(m=><option key={m.id} value={m.id}>{m.member_code} — {m.full_name} ({groupName(m.group_id)})</option>)}</select>)}
   {field(t('Jina kamili','Full name'),<input required readOnly value={userForm.display_name}/>)}
  </>:field(t('Jina kamili','Full name'),<input required value={userForm.display_name} onChange={e=>setUserForm({...userForm,display_name:e.target.value})}/>)}
  {field(t('Barua pepe ya kuingia','Login email'),<input type="email" required value={userForm.email} onChange={e=>setUserForm({...userForm,email:e.target.value.trim()})}/>)}
  {field(t('Namba ya simu (si lazima)','Phone number (optional)'),<input value={userForm.phone_number} onChange={e=>setUserForm({...userForm,phone_number:e.target.value})}/>)}
  {field(t('Aina ya mtumiaji','User type'),<select value={userForm.role} onChange={e=>setUserForm({...userForm,role:e.target.value,job_title:'',member_id:'',display_name:'',group_ids:[]})}>
   <option value="GROUP_LEADER">{t('Mwenyekiti / Kiongozi wa kikundi','Group chairperson / leader')}</option>
   <option value="GROUP_SECRETARY">{t('Katibu wa kikundi','Group secretary')}</option>
   <option value="GROUP_TREASURER">{t('Mweka hazina','Group treasurer')}</option>
   <option value="BANK_REPRESENTATIVE">{t('Mwakilishi wa benki','Bank representative')}</option>
   <option value="COORDINATOR">{t('Mratibu wa mradi','Project coordinator')}</option>
   <option value="WCS_STAFF">WCS Staff</option>
  </select>)}
  {field(t('Cheo / nafasi ya kazi','Job title / position'),<select required value={userForm.job_title} onChange={e=>setUserForm({...userForm,job_title:e.target.value})}><option value="">{t('Chagua cheo','Select job title')}</option>{(({
   WCS_STAFF:['Marine Research Assistant','Project Officer','Finance Officer','M&E Officer','Field Officer','Other'],
   COORDINATOR:['Project Coordinator','MCA Coordinator','Livelihood Coordinator'],
   GROUP_LEADER:['Group Chairperson'],
   GROUP_SECRETARY:['Group Secretary'],
   GROUP_TREASURER:['Group Treasurer'],
   BANK_REPRESENTATIVE:['Bank Representative']
  } as Record<string,string[]>)[userForm.role]||[]).map(x=><option key={x} value={x}>{x}</option>)}</select>)}
  {userForm.role==='BANK_REPRESENTATIVE'&&field(t('Kikundi anachowakilisha','Represented group'),<select required value={userForm.group_ids[0]||''} onChange={e=>setUserForm({...userForm,group_ids:e.target.value?[e.target.value]:[]})}><option value="">{t('Chagua kikundi','Select group')}</option>{groups.filter(g=>g.is_active!==false).map(g=><option key={g.id} value={g.id}>{g.group_name}</option>)}</select>)}
 </div>
 {field(t('Picha ya mtumiaji (si lazima)','User photo (optional)'),<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setNewUserPhoto(e.target.files?.[0]||null)}/>)}
 {['GROUP_LEADER','GROUP_SECRETARY','GROUP_TREASURER','BANK_REPRESENTATIVE'].includes(userForm.role)?<div className="notice"><b>{t('Ruhusa za kikundi','Group access permissions')}:</b> {userForm.role==='GROUP_TREASURER'?t('Ataona kikundi chake na kurekodi amana, mikopo na kusimamia miamala kulingana na nafasi yake.','Can view the assigned group and manage deposits, loans and transactions according to the Treasurer role.'):userForm.role==='GROUP_SECRETARY'?t('Ataona kikundi chake na kusimamia taarifa za wanachama na kazi za katibu.','Can view the assigned group and manage member records and secretary tasks.'):userForm.role==='BANK_REPRESENTATIVE'?t('Ataona kikundi alichopangiwa pekee.','Can view only the group assigned to them.'):t('Ataona kikundi chake pekee na kuthibitisha hatua za kikundi.','Can view only their assigned group and confirm group-level steps.')}</div>:<div className="notice ok"><b>{userForm.role==='COORDINATOR'?'Coordinator':'WCS Staff'}:</b> {t('Ufikiaji wa vikundi vyote kulingana na nafasi ya kazi; hakuna kikomo cha kikundi.','Access to all groups according to the assigned job role; no group restriction.')}</div>}
 <p className="ec-hint">{t('Mfumo utatuma mwaliko kwa email ili mtumiaji aweke nywila yake.','The system will send an email invitation so the user can set their password.')}</p>
 <button className="primary-btn" disabled={busy}>{t('Sajili mtumiaji na tuma email','Register user and send email')}</button>
 </form>}{signupRequests.length>0&&<section className="panel"><div className="panel-heading"><div><h3>{t('Maombi mapya ya usajili','Pending registration requests')}</h3><p>{t('Chagua nafasi na kikundi cha mwisho kabla ya kuidhinisha.','Assign the final role and group before approval.')}</p></div><span className="chart-tag">{signupRequests.length} PENDING</span></div>{signupRequests.map(req=><div className="notice" key={req.id} style={{marginBottom:12}}><b>{req.display_name}</b> — {req.email}<p>{t('Nafasi iliyoombwa: ','Requested position: ')}{req.requested_position} · {t('Kikundi: ','Group: ')}{req.requested_group||'—'}</p>{req.phone_number&&<p>{req.phone_number}</p>}{req.applicant_notes&&<p>{req.applicant_notes}</p>}<div className="ec-form-grid"><label>{t('Nafasi utakayompa','Approved role')}<select value={reviewRole} onChange={e=>setReviewRole(e.target.value)}><option value="GROUP_LEADER">GROUP_LEADER</option><option value="GROUP_SECRETARY">GROUP_SECRETARY</option><option value="GROUP_TREASURER">GROUP_TREASURER</option><option value="COORDINATOR">COORDINATOR</option><option value="WCS_STAFF">WCS_STAFF</option><option value="BANK_REPRESENTATIVE">BANK_REPRESENTATIVE</option> </select></label>{!['WCS_STAFF','COORDINATOR'].includes(reviewRole)&&<label>{t('Kikundi utakachompa','Assigned group')}<select value={reviewGroupId} onChange={e=>setReviewGroupId(e.target.value)}><option value="">{t('Chagua kikundi','Select group')}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.group_name}</option>)}</select></label>}<label><input type="checkbox" checked={reviewCanEdit} onChange={e=>setReviewCanEdit(e.target.checked)}/> {t('Ruhusu kuhariri miamala','Allow transaction editing')}</label></div><div className="ec-actions"><button className="primary-btn" disabled={busy} onClick={()=>void approveSignupRequest(req)}>{t('Idhinisha akaunti','Approve account')}</button><button className="secondary-btn" disabled={busy} onClick={()=>void rejectSignupRequest(req)}>{t('Kataa ombi','Reject request')}</button><button className="secondary-btn" disabled={busy} onClick={()=>void deleteSignupRequest(req)}>{t('Futa ombi','Delete request')}</button></div></div>)}</section>}<div className="table-wrap"><table><thead><tr><th>{t('Jina','Name')}</th><th>{t('Email','Email')}</th><th>{t('Nafasi','Role')}</th><th>{t('Cheo','Title')}</th><th>{t('Hali','Status')}</th></tr></thead><tbody>{userRows.map(u=><tr key={u.user_id}><td>{u.display_name}</td><td>{u.username||'—'}</td><td>{u.role}</td><td>{u.job_title||'—'}</td><td>{u.is_active?'ACTIVE':'INACTIVE'}</td></tr>)}</tbody></table></div></section>}<section className="panel excel-import-panel"><div className="panel-heading"><div><h3>{t('Pakia kitabu cha Excel','Upload Excel workbook')}</h3><p>{t('Tumia kitabu cha Credit and Savings Registry chenye laha sita. Mfumo utaoanisha safu za Excel na hifadhidata iliyopo.','Use the Credit and Savings Registry workbook with its six sheets. The app maps Excel columns to the existing database.')}</p></div><span className="chart-tag">.XLSX</span></div>
 <div className="excel-upload-area"><label className="excel-file-label"><span className="excel-file-icon">↑</span><span><b>{t('Chagua Excel file','Choose Excel file')}</b><small>{t('Credit and Savings Registry - WCS.xlsx','Excel workbook (.xlsx)')}</small></span><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>void handleExcelFile(e.target.files?.[0])}/></label>{excelFileName&&<p className="ec-hint">{t('Faili iliyochaguliwa: ','Selected file: ')}<b>{excelFileName}</b></p>}</div>
 {excelError&&<p className="notice error">{excelError}</p>}{excelResult&&<p className="notice ok">{excelResult}</p>}
 {excelSheets.length>0&&<><h4>{t('Muhtasari wa workbook','Workbook summary')}</h4><div className="excel-sheet-grid">{['Users','Deposits','Loans','Reports','Bank Accounts','Bank Transactions'].map(name=>{const sheet=excelSheets.find(x=>normalizeKey(x.name)===normalizeKey(name));return <div className="excel-sheet-stat" key={name}><span>{excelLabel(name)}</span><b>{sheet?.rows.length||0}</b><small>{t('mistari ya data','data rows')}</small></div>})}</div>
 <div className="excel-preview"><h4>{t('Muonekano wa awali wa wanachama','Members preview')}</h4><div className="table-wrap"><table><thead><tr><th>{excelLabel('Old Member ID')}</th><th>{excelLabel('Member ID (new)')}</th><th>{excelLabel('Full Name')}</th><th>{excelLabel('Group Name')}</th></tr></thead><tbody>{(getSheetPreview(excelSheets,'Users')).slice(0,5).map((row,i)=><tr key={i}><td>{row['Old Member ID']||'—'}</td><td>{row['Member ID']}</td><td>{row['Full Name']}</td><td>{row['Group Name']}</td></tr>)}</tbody></table></div></div>
 <div className="excel-import-notes"><b>{t('Muhimu kabla ya ku-import','Important before importing')}</b><ul><li>{t('Initial Deposit itawekwa kama opening savings; Deposits sheet itaingizwa kama miamala tofauti ili kuepuka kuhesabu mara mbili.','Initial Deposit is saved as opening savings; Deposits are imported separately to avoid double counting.')}</li><li>{t('Deposit ID na Loan ID zitatumika kutambua miamala iliyokwishaingizwa.','Deposit ID and Loan ID are used to detect previously imported transactions.')}</li><li>{t('Reports sheet haitatumika kuingiza data; ripoti zitahesabiwa kutoka database.','The Reports sheet is not imported; reports are calculated from the database.')}</li><li>{t('Import itaongeza au kusasisha taarifa; haitafuta rekodi zilizopo.','Import adds or updates records; it does not delete existing records.')}</li></ul></div>
 <button className="primary-btn" disabled={excelImporting||!isAdmin} onClick={()=>void importExcelWorkbook()}>{excelImporting?t('Inaingiza data...','Importing...'):t('Thibitisha na ingiza data','Confirm & import data')}</button>{!isAdmin&&<p className="ec-hint">{t('Ni SYSTEM_ADMIN pekee anayeruhusiwa ku-import workbook.','Only SYSTEM_ADMIN can import a workbook.')}</p>}</>}
 </section></>;
 };
 useEffect(()=>{void loadBrandAssets();},[session?.user?.id,profile?.avatar_path]);

 if(!session||authMode==='set-password')return <main className="auth-shell"><section className="auth-card"><div className="language-switch auth-language"><button className={lang==='sw'?'selected':''} onClick={()=>setLang('sw')}>Kiswahili</button><button className={lang==='en'?'selected':''} onClick={()=>setLang('en')}>English</button></div><div className="brand-mark">{logoUrl?<img className="brand-logo-image" src={logoUrl} alt="ECO CONNECT"/>:'E'}</div><h1>ECO CONNECT</h1><p className="muted">Hisa Eco Save &amp; Credit Management</p>
 {authMode==='login'&&<><form className="auth-form" onSubmit={login}><label>Email</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/><label>{t('Nywila','Password')}</label><div className="password-row"><input type={showPw?'text':'password'} required value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="show-btn" onClick={()=>setShowPw(!showPw)}>{showPw?t('Ficha','Hide'):t('Onyesha','Show')}</button></div><button className="primary-btn" disabled={busy}>{busy?t('Inaingia...','Signing in...'):t('Ingia','Sign in')}</button></form><button type="button" className="secondary-btn" onClick={()=>{setAuthMode('register');setMsg('');}}>{t('Sajili akaunti mpya','Register new account')}</button></>}
 {authMode==='register'&&<form className="auth-form" onSubmit={startSignup}><p>{t('Jaza taarifa za maombi. Nafasi utakayoomba si ruhusa ya moja kwa moja; Admin ataamua nafasi na vikundi.','Submit your application details. The requested position does not grant access; the administrator will assign the final role and groups.')}</p><label>{t('Jina kamili','Full name')}</label><input required value={signup.display_name} onChange={e=>setSignup({...signup,display_name:e.target.value})}/><label>Email</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/><label>{t('Namba ya simu','Phone number')}</label><input value={signup.phone_number} onChange={e=>setSignup({...signup,phone_number:e.target.value})}/><label>{t('Nafasi unayoomba','Requested position')}</label><select value={signup.requested_position} onChange={e=>setSignup({...signup,requested_position:e.target.value})}><option>Group Leader</option><option>Group Secretary</option><option>Group Treasurer</option><option>Coordinator</option><option>Bank Representative</option><option>WCS Staff (subject to verification)</option><option>Member</option></select><label>{t('Jina la kikundi (ikiwa kinahusika)','Group name (if applicable)')}</label><input value={signup.requested_group} onChange={e=>setSignup({...signup,requested_group:e.target.value})}/><label>{t('Maelezo ya ziada','Additional information')}</label><textarea value={signup.applicant_notes} onChange={e=>setSignup({...signup,applicant_notes:e.target.value})}/><button className="primary-btn" disabled={busy}>{busy?t('Inatuma...','Sending...'):t('Tuma kiungo cha uthibitisho kwenye email','Send verification link to email')}</button></form>}
 {authMode==='verify'&&<div className="auth-form"><p>{t('Tumetuma kiungo cha uthibitisho kwenye barua pepe yako. Fungua email hiyo na ubofye “Sign in” ili kuthibitisha email na kuendelea.','We sent a verification link to your email. Open it and click “Sign in” to verify your email and continue.')}</p><p><b>{email}</b></p><button type="button" className="primary-btn" disabled={busy} onClick={()=>void resendSignupMagicLink()}>{busy?t('Inatuma...','Sending...'):t('Tuma kiungo tena','Resend verification link')}</button><button type="button" className="secondary-btn" onClick={()=>{setAuthMode('register');setMsg('');}}>{t('Rudi kwenye usajili','Back to registration')}</button></div>}
 {authMode==='set-password'&&<form className="auth-form" onSubmit={finishSignup}><label>{t('Tengeneza nywila (angalau herufi 8)','Create password (at least 8 characters)')}</label><input type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)}/><button className="primary-btn" disabled={busy}>{t('Tuma ombi la usajili','Submit registration')}</button></form>}
 {authMode==='pending'&&<div><p>{t('Ombi lako limeshawasilishwa. Admin atakagua taarifa zako na kukupa ruhusa zinazofaa.','Your application has been submitted. An administrator will review your details and assign appropriate access.')}</p><button className="secondary-btn" onClick={()=>{setAuthMode('login');setMsg('');}}>{t('Rudi kuingia','Back to sign in')}</button></div>}
 {msg&&<p className="notice">{msg}</p>}<p className="auth-footer">Wildlife Conservation Society</p></section></main>;
 if (!profile) return (
  <main className="auth-shell">
    <section className="auth-card">
      <h1>ECO CONNECT</h1>
      <p>
        {msg || t(
          'Imeshindikana kupata taarifa za akaunti yako. Tafadhali jaribu tena.',
          'Unable to load your account profile. Please try again.'
        )}
      </p>
      <button className="primary-btn" onClick={logout}>
        {t('Toka', 'Sign out')}
      </button>
    </section>
  </main>
);

if (profile.is_active !== true) return (
  <main className="auth-shell">
    <section className="auth-card">
      <h1>ECO CONNECT</h1>
      <p>{t(
        'Akaunti haijawezeshwa. Wasiliana na msimamizi.',
        'Account is not active. Contact the administrator.'
      )}</p>
      <button className="primary-btn" onClick={logout}>
        {t('Toka', 'Sign out')}
      </button>
    </section>
  </main>
);
 const active= NAV.find(n=>n.id===page);
 return <div className="app-layout"><aside className="sidebar"><div className="sidebar-brand"><div className="brand-mark small">{logoUrl?<img className="brand-logo-image" src={logoUrl} alt="ECO CONNECT"/>:'E'}</div><div><strong>ECO CONNECT</strong><span>HISA ECO</span></div></div><div className="nav-caption">{t('MENYU KUU','MAIN MENU')}</div><nav className="main-nav">{NAV.filter(n=>n.id!=='settings'||isAdmin).filter(n=>!['bank','bank-transactions'].includes(n.id)||['SYSTEM_ADMIN','PROJECT_MANAGER','WCS_STAFF','COORDINATOR','BANK_REPRESENTATIVE'].includes(role)).map(n=><button key={n.id} className={page===n.id?'nav-link active':'nav-link'} onClick={()=>{setPage(n.id);setSearch('');setMsg('')}}><span className="nav-icon">{n.icon}</span><span>{t(n.sw,n.en)}</span></button>)}</nav><button className="nav-link logout-link" onClick={logout}><span className="nav-icon">↪</span>{t('Toka','Sign out')}</button><div className="sidebar-footer">ECO CONNECT<br/><span>Hisa Eco Save &amp; Credit</span></div></aside><main className="main-area"><header className="topbar"><div><div className="eyebrow">ECO CONNECT</div><h1>{active?t(active.sw,active.en):'Dashboard'}</h1></div><div className="topbar-right"><div className="language-switch"><button className={lang==='sw'?'selected':''} onClick={()=>setLang('sw')}>Kiswahili</button><button className={lang==='en'?'selected':''} onClick={()=>setLang('en')}>English</button></div><button className="profile-chip profile-button" onClick={()=>setPage('settings')}><div className="avatar">{avatarUrl?<img src={avatarUrl} alt="Profile"/>:(profile.display_name||'U').slice(0,2).toUpperCase()}</div><div><strong>{profile.display_name}</strong><span>{role}</span></div></button></div></header><div className="content-area"><div className="access-line"><span className="status-dot"/>{t('Ufikiaji: ','Access: ')}{role} • {isManager?t('Vikundi vyote','All groups'):t('Vikundi vilivyoruhusiwa','Permitted groups')}</div>{msg&&<p className="notice">{msg}</p>}{busy&&<p className="ec-hint">{t('Inachakata...','Processing...')}</p>}{renderPage()}<footer className="page-footer">ECO CONNECT <span>•</span> Hisa Eco Save &amp; Credit <span>•</span> Toleo 0.1.6</footer></div></main></div>;
}
