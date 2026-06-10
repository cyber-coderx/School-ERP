/**
 * In-memory database — mysql2-compatible interface.
 * Replaces MySQL so the server runs without any DB installation.
 */
'use strict';
const bcrypt = require('bcryptjs');

const store = {};
const counters = {};

function getTable(n) { if (!store[n]) store[n] = []; return store[n]; }
function nextId(n) { counters[n] = (counters[n] || 0) + 1; return counters[n]; }

async function seed() {
  const ts = new Date().toISOString();
  store.levels = [{id:1,name:'KG',description:'Kindergarten',display_order:1,created_at:ts},{id:2,name:'Primary',description:'Primary School',display_order:2,created_at:ts},{id:3,name:'JHS',description:'Junior High School',display_order:3,created_at:ts}];
  counters.levels = 3;
  store.classes = [{id:1,name:'KG1',level_id:1,class_teacher_id:1,capacity:30,status:'active',created_at:ts},{id:2,name:'KG2',level_id:1,class_teacher_id:2,capacity:30,status:'active',created_at:ts},{id:3,name:'Basic1',level_id:2,class_teacher_id:3,capacity:35,status:'active',created_at:ts},{id:4,name:'Basic2',level_id:2,class_teacher_id:4,capacity:35,status:'active',created_at:ts},{id:5,name:'Basic3',level_id:2,class_teacher_id:5,capacity:35,status:'active',created_at:ts},{id:6,name:'Basic4',level_id:2,class_teacher_id:6,capacity:35,status:'active',created_at:ts},{id:7,name:'Basic5',level_id:2,class_teacher_id:7,capacity:35,status:'active',created_at:ts},{id:8,name:'Basic6',level_id:2,class_teacher_id:8,capacity:35,status:'active',created_at:ts},{id:9,name:'JHS1',level_id:3,class_teacher_id:9,capacity:40,status:'active',created_at:ts},{id:10,name:'JHS2',level_id:3,class_teacher_id:10,capacity:40,status:'active',created_at:ts},{id:11,name:'JHS3',level_id:3,class_teacher_id:11,capacity:40,status:'active',created_at:ts}];
  counters.classes = 11;
  store.subjects = [{id:1,name:'Mathematics',code:'MATH',description:'Core mathematics',category:'core',created_at:ts},{id:2,name:'English Language',code:'ENG',description:'English language',category:'core',created_at:ts},{id:3,name:'Integrated Science',code:'SCI',description:'Integrated science',category:'core',created_at:ts},{id:4,name:'Social Studies',code:'SOC',description:'Social studies',category:'core',created_at:ts},{id:5,name:'RME',code:'RME',description:'Religious and moral education',category:'elective',created_at:ts},{id:6,name:'French',code:'FRE',description:'French language',category:'elective',created_at:ts},{id:7,name:'ICT',code:'ICT',description:'Information technology',category:'elective',created_at:ts},{id:8,name:'Physical Education',code:'PE',description:'PE and health',category:'elective',created_at:ts},{id:9,name:'Creative Arts',code:'ART',description:'Creative arts',category:'elective',created_at:ts},{id:10,name:'Ghanaian Language',code:'GHL',description:'Ghanaian language',category:'core',created_at:ts}];
  counters.subjects = 10;
  const td=[{f:'Kwame',l:'Asante',e:'kwame.asante@school.edu.gh',p:'0244123456',q:'B.Ed Mathematics',s:'Mathematics'},{f:'Ama',l:'Mensah',e:'ama.mensah@school.edu.gh',p:'0244123457',q:'B.Ed English',s:'English Language'},{f:'Kofi',l:'Boateng',e:'kofi.boateng@school.edu.gh',p:'0244123458',q:'B.Ed Science',s:'Integrated Science'},{f:'Akua',l:'Darko',e:'akua.darko@school.edu.gh',p:'0244123459',q:'B.Ed Social Studies',s:'Social Studies'},{f:'Emmanuel',l:'Asare',e:'emmanuel.asare@school.edu.gh',p:'0244123460',q:'M.Ed Mathematics',s:'Mathematics'},{f:'Grace',l:'Owusu',e:'grace.owusu@school.edu.gh',p:'0244123461',q:'B.Ed English',s:'English Language'},{f:'Samuel',l:'Sarpong',e:'samuel.sarpong@school.edu.gh',p:'0244123462',q:'B.Ed Science',s:'Integrated Science'},{f:'Abena',l:'Adjei',e:'abena.adjei@school.edu.gh',p:'0244123463',q:'Ph.D Mathematics',s:'Mathematics'},{f:'Yaw',l:'Tetteh',e:'yaw.tetteh@school.edu.gh',p:'0244123464',q:'B.Ed ICT',s:'ICT'},{f:'Adwoa',l:'Amoah',e:'adwoa.amoah@school.edu.gh',p:'0244123465',q:'B.Ed French',s:'French'},{f:'Kojo',l:'Kumi',e:'kojo.kumi@school.edu.gh',p:'0244123466',q:'B.Ed PE',s:'Physical Education'},{f:'Esi',l:'Mensa',e:'esi.mensa@school.edu.gh',p:'0244123467',q:'B.Ed Arts',s:'Creative Arts'}];
  store.teachers=td.map((t,i)=>({id:i+1,teacher_id:`TCH${String(i+1).padStart(4,'0')}`,first_name:t.f,last_name:t.l,other_names:null,email:t.e,phone:t.p,qualification:t.q,specialization:t.s,hire_date:`202${Math.floor(i/4)}-01-01`,status:'active',salary:2500+i*150,address:`${i+1} Teacher Lane`,date_of_birth:null,created_at:ts,updated_at:ts}));
  counters.teachers=12;
  store.teacher_subjects=[];let tsId=1;
  store.teachers.forEach((t,ti)=>{const subId=(ti%10)+1;store.classes.forEach((c,ci)=>{if(ci%4===ti%4){store.teacher_subjects.push({id:tsId++,teacher_id:t.id,subject_id:subId,class_id:c.id,is_class_teacher:false,created_at:ts})}})});
  counters.teacher_subjects=tsId-1;
  store.class_subjects=[];let csId=1;
  store.classes.forEach(cls=>{[1,2,3,4,5,6].forEach(sid=>{store.class_subjects.push({id:csId++,class_id:cls.id,subject_id:sid,teacher_id:null,created_at:ts})})});
  counters.class_subjects=csId-1;
  const ah=await bcrypt.hash('admin123',10),th=await bcrypt.hash('teacher123',10),fh=await bcrypt.hash('finance123',10);
  store.users=[{id:1,username:'admin',password:ah,role:'admin',email:'admin@school.edu.gh',phone:'0244000001',first_name:'System',last_name:'Admin',status:'active',last_login:null,teacher_id:null,created_at:ts,updated_at:ts},{id:2,username:'teacher',password:th,role:'teacher',email:'kwame.asante@school.edu.gh',phone:'0244123456',first_name:'Kwame',last_name:'Asante',status:'active',last_login:null,teacher_id:1,created_at:ts,updated_at:ts},{id:3,username:'finance',password:fh,role:'finance',email:'finance@school.edu.gh',phone:'0244000003',first_name:'Finance',last_name:'Officer',status:'active',last_login:null,teacher_id:null,created_at:ts,updated_at:ts}];
  counters.users=3;
  const sn=[['Amara','Osei'],['Kwame','Mensah'],['Esi','Boateng'],['Kofi','Asante'],['Akosua','Darko'],['Yaw','Appiah'],['Abena','Kumi'],['Kwesi','Owusu'],['Adwoa','Sarpong'],['Nana','Boateng'],['Samuel','Asare'],['Grace','Ofori'],['Emmanuel','Tetteh'],['Abigail','Adjei'],['Joseph','Mensah'],['Charlotte','Asante'],['Daniel','Boakye'],['Eunice','Darko'],['Frederick','Owusu'],['Hannah','Sarpong'],['Isaac','Amoah'],['Josephine','Kumi'],['Kenneth','Tetteh'],['Lydia','Adjei'],['Michael','Mensah'],['Nancy','Boateng'],['Oliver','Asare'],['Patricia','Darko'],['Quincy','Owusu'],['Rachel','Sarpong'],['Stephen','Amoah'],['Theresa','Kumi']];
  store.students=sn.map(([f,l],i)=>({id:i+1,student_id:`STU${String(i+1).padStart(4,'0')}`,first_name:f,last_name:l,other_names:null,date_of_birth:`200${5+(i%8)}-${String(1+(i%12)).padStart(2,'0')}-${String(1+(i%28)).padStart(2,'0')}`,gender:i%2===0?'male':'female',address:`${i+1} Student Lane`,phone:`024${String(4000000+i*37)}`,email:`${f.toLowerCase()}.${l.toLowerCase()}@student.school.edu.gh`,class_id:(i%11)+1,enrollment_date:`202${Math.floor(i/10)+2}-09-01`,status:'active',guardian_name:`Parent of ${f}`,guardian_phone:`024${String(5000000+i*41)}`,guardian_email:`parent.${f.toLowerCase()}@gmail.com`,guardian_relationship:'parent',emergency_contact:`Guardian ${l}`,emergency_phone:`024${String(6000000+i*43)}`,medical_info:null,father_name:`Mr. ${l}`,father_phone:null,father_email:null,father_occupation:null,father_address:null,mother_name:`Mrs. ${l}`,mother_phone:null,mother_email:null,mother_occupation:null,mother_address:null,blood_group:['A+','B+','O+','AB+','A-','O-'][i%6],allergies:null,chronic_conditions:null,medications:null,health_insurance_provider:null,health_insurance_number:null,created_at:ts,updated_at:ts}));
  counters.students=32;
  store.exams=[{id:1,name:'First Term Exam 2025',term:'First Term',academic_year:'2025-2026',date:'2025-12-01',created_at:ts},{id:2,name:'Second Term Exam 2026',term:'Second Term',academic_year:'2025-2026',date:'2026-03-15',created_at:ts},{id:3,name:'Third Term Exam 2026',term:'Third Term',academic_year:'2025-2026',date:'2026-06-15',created_at:ts}];
  counters.exams=3;
  store.results=[];let rId=1;
  store.students.slice(0,20).forEach(s=>{[1,2,3,4].forEach(sid=>{const sc=40+Math.floor(Math.random()*60);let g='F';if(sc>=80)g='A';else if(sc>=70)g='B';else if(sc>=60)g='C';else if(sc>=50)g='D';else if(sc>=40)g='E';store.results.push({id:rId++,student_id:s.id,subject_id:sid,exam_id:1,score:sc,grade:g,recorded_by:2,created_at:ts})})});
  counters.results=rId-1;
  store.attendance=[];store.attendance_records=[];let aId=1,arId=1;
  ['2026-05-19','2026-05-20','2026-05-21','2026-05-22','2026-05-25'].forEach(date=>{store.classes.slice(0,5).forEach(cls=>{store.attendance.push({id:aId,class_id:cls.id,date,term:'Third Term',created_at:ts});const cs=store.students.filter(s=>s.class_id===cls.id);cs.forEach((s,si)=>{store.attendance_records.push({id:arId++,attendance_id:aId,student_id:s.id,status:si%7===0?'absent':si%11===0?'late':'present',created_at:ts})});aId++})});
  counters.attendance=aId-1;counters.attendance_records=arId-1;
  store.fee_structure=[];let fsId=1;
  store.classes.forEach(cls=>{['First Term','Second Term','Third Term'].forEach(term=>{const tf=800+(cls.level_id-1)*200,of=150;store.fee_structure.push({id:fsId++,class_id:cls.id,term,academic_year:'2025-2026',tuition_fee:tf,other_fees:of,total_fee:tf+of,created_at:ts})})});
  counters.fee_structure=fsId-1;
  store.payments=[];let pId=1;
  store.students.forEach((s,i)=>{if(i%4!==3){const fr=store.fee_structure.find(f=>f.class_id===s.class_id&&f.term==='Third Term');const total=fr?fr.total_fee:950;const amount=i%4===0?total:i%4===1?total:Math.round(total*0.6);store.payments.push({id:pId,student_id:s.id,amount,
        payment_method:['Cash','Mobile Money','Bank Transfer'][i%3],
        term:'Third Term',academic_year:'2025-2026',
        receipt_number:`RCP-2026-${String(pId).padStart(5,'0')}`,
        fee_type:'Tuition Fee',
        payment_items:JSON.stringify([{fee_type:'Tuition Fee',amount:amount}]),
        reference:null,notes:null,recorded_by:1,
        balance_before:total-amount,balance_after:Math.max(0,total-(amount)),
        status:'completed',
        payment_date:`2026-${String(3+(i%3)).padStart(2,'0')}-${String(1+(i%28)).padStart(2,'0')}`,
        created_at:ts,updated_at:ts});pId++}});
  counters.payments=pId-1;
  store.student_balance=store.students.map(s=>{const fr=store.fee_structure.find(f=>f.class_id===s.class_id&&f.term==='Third Term');const total=fr?fr.total_fee:950;const paid=store.payments.filter(p=>p.student_id===s.id).reduce((sum,p)=>sum+Number(p.amount),0);return{id:s.id,student_id:s.id,total_due:total,balance:total-paid,created_at:ts}});
  counters.student_balance=store.students.length;
  store.expenses=[{id:1,category:'salaries',description:'Staff salaries - April 2026',amount:45000,expense_date:'2026-04-30',recorded_by:1,date:'2026-04-30',created_at:ts},{id:2,category:'utilities',description:'Electricity bill',amount:2800,expense_date:'2026-04-15',recorded_by:1,date:'2026-04-15',created_at:ts},{id:3,category:'supplies',description:'School supplies',amount:3500,expense_date:'2026-04-10',recorded_by:1,date:'2026-04-10',created_at:ts},{id:4,category:'infrastructure',description:'Classroom maintenance',amount:8500,expense_date:'2026-04-05',recorded_by:1,date:'2026-04-05',created_at:ts},{id:5,category:'salaries',description:'Staff salaries - May 2026',amount:45000,expense_date:'2026-05-30',recorded_by:1,date:'2026-05-30',created_at:ts}];
  counters.expenses=5;
  store.staff=[{id:1,staff_id:'STF0001',first_name:'John',last_name:'Brew',other_names:null,role:'Administrator',department:'Admin',email:'john.brew@school.edu.gh',phone:'0244700001',hire_date:'2020-01-01',status:'active',salary:3000,address:'1 Admin St',date_of_birth:null,created_at:ts,updated_at:ts},{id:2,staff_id:'STF0002',first_name:'Mary',last_name:'Ampah',other_names:null,role:'Accountant',department:'Finance',email:'mary.ampah@school.edu.gh',phone:'0244700002',hire_date:'2019-03-01',status:'active',salary:2800,address:'2 Finance St',date_of_birth:null,created_at:ts,updated_at:ts},{id:3,staff_id:'STF0003',first_name:'Isaac',last_name:'Quaye',other_names:null,role:'Security',department:'Operations',email:null,phone:'0244700003',hire_date:'2021-06-01',status:'active',salary:1200,address:'3 Security Rd',date_of_birth:null,created_at:ts,updated_at:ts}];
  counters.staff=3;
  store.salary_structure=[{id:1,staff_id:1,basic_salary:2500,allowances:600,deductions:100,net_salary:3000,effective_date:'2024-01-01',created_at:ts},{id:2,staff_id:2,basic_salary:2300,allowances:600,deductions:100,net_salary:2800,effective_date:'2024-01-01',created_at:ts},{id:3,staff_id:3,basic_salary:1100,allowances:200,deductions:100,net_salary:1200,effective_date:'2024-01-01',created_at:ts}];
  counters.salary_structure=3;
  store.salary_payments=[];counters.salary_payments=0;
  store.announcements=[{id:1,title:'End of Term Examination Schedule',description:'Third-term exams commence on June 15th.',content:'Full details sent to class teachers.',category:'academic',priority:'high',created_by:1,status:'published',is_pinned:1,created_at:'2026-05-22T08:00:00.000Z'},{id:2,title:'PTA Meeting — June 3rd',description:'Parents invited to PTA meeting June 3rd at 3:00 PM.',content:'',category:'general',priority:'medium',created_by:1,status:'published',is_pinned:0,created_at:'2026-05-20T09:00:00.000Z'},{id:3,title:'Staff Professional Development Day',description:'No classes Friday May 30th. Staff must attend workshop.',content:'',category:'staff',priority:'medium',created_by:1,status:'published',is_pinned:0,created_at:'2026-05-18T10:00:00.000Z'},{id:4,title:'Fee Payment Deadline Reminder',description:'Third-term fee deadline May 31st.',content:'Contact accounts office for payment plans.',category:'finance',priority:'high',created_by:1,status:'published',is_pinned:1,created_at:'2026-05-15T08:30:00.000Z'},{id:5,title:'Sports Day Postponed',description:'Sports Day moved to June 7th due to rainfall.',content:'',category:'general',priority:'low',created_by:1,status:'published',is_pinned:0,created_at:'2026-05-14T11:00:00.000Z'}];
  counters.announcements=5;
  store.schedules=[];counters.schedules=0;
  store.assignments=[];counters.assignments=0;
  console.log('✅ DB seeded:', {students:store.students.length,teachers:store.teachers.length,users:store.users.length});
}

/* ─── SQL ENGINE ────────────────────────────────────────────────── */
const nowStr=()=>new Date().toISOString();

function interpolate(sql,params){let i=0;return sql.replace(/\?/g,()=>{const p=params[i++];if(p===null||p===undefined)return'NULL';if(typeof p==='number')return p;if(typeof p==='boolean')return p?1:0;return`'${String(p).replace(/'/g,"''")}'`;});}

// Smart comma splitter that respects single-quoted strings (for VALUES clauses)
function splitSQL(str){
  const parts=[];let inStr=false,start=0;
  for(let i=0;i<str.length;i++){
    const ch=str[i];
    if(ch==="'"&&str[i-1]!=="\\"){inStr=!inStr;}
    else if(ch===','&&!inStr){parts.push(str.slice(start,i).trim());start=i+1;}
  }
  parts.push(str.slice(start).trim());
  return parts;
}

function unquoteSQL(v){
  if(v===undefined||v===null||v==='NULL')return null;
  if(typeof v==='string'&&v.startsWith("'")&&v.endsWith("'"))return v.slice(1,-1).replace(/''/g,"'");
  if(typeof v==='string'&&!isNaN(Number(v))&&v!=='')return Number(v);
  return v||null;
}

function unquote(v){if(typeof v!=='string')return v;if((v.startsWith("'")&&v.endsWith("'"))||(v.startsWith('"')&&v.endsWith('"')))return v.slice(1,-1).replace(/''/g,"'");return v;}

function getCellVal(expr,row){
  expr=expr.trim();
  if(/^MONTH\s*\(/i.test(expr)){const i=expr.replace(/^MONTH\s*\(/i,'').replace(/\)$/,'').trim();const v=getCellVal(i,row);return v?new Date(v).getMonth()+1:null;}
  if(/^YEAR\s*\(/i.test(expr)){const i=expr.replace(/^YEAR\s*\(/i,'').replace(/\)$/,'').trim();const v=getCellVal(i,row);return v?new Date(v).getFullYear():null;}
  if(/^DATE\s*\(/i.test(expr)){const i=expr.replace(/^DATE\s*\(/i,'').replace(/\)$/,'').trim();const v=getCellVal(i,row);return v?String(v).slice(0,10):null;}
  if(/^COALESCE\s*\(/i.test(expr)){const i=expr.replace(/^COALESCE\s*\(/i,'').slice(0,-1);for(const p of i.split(',')){{const v=getCellVal(p.trim(),row);if(v!==null&&v!==undefined)return v;}}return null;}
  if(/^CONCAT\s*\(/i.test(expr)){const i=expr.replace(/^CONCAT\s*\(/i,'').slice(0,-1);return i.split(',').map(p=>getCellVal(p.trim(),row)||'').join('');}
  if(/^ROUND\s*\(/i.test(expr)){const i=expr.replace(/^ROUND\s*\(/i,'').slice(0,-1);const[ne,d]=i.split(',');return Math.round(Number(getCellVal(ne.trim(),row)||0)*Math.pow(10,Number(d||0)))/Math.pow(10,Number(d||0));}
  if(/^DATE_FORMAT\s*\(/i.test(expr)){const i=expr.replace(/^DATE_FORMAT\s*\(/i,'').slice(0,-1);const[c,f]=i.split(',');const v=getCellVal(c.trim(),row);if(!v)return null;const dt=new Date(v);return unquote(f.trim()).replace('%Y',dt.getFullYear()).replace('%m',String(dt.getMonth()+1).padStart(2,'0'));}
  if(/^NOW\s*\(\s*\)/i.test(expr))return nowStr();
  if(/^CURRENT_DATE/i.test(expr))return new Date().toISOString().slice(0,10);
  if(/^LAST_DAY\s*\(/i.test(expr))return new Date().toISOString().slice(0,10);
  if(expr.startsWith("'")||expr.startsWith('"'))return unquote(expr);
  if(!isNaN(Number(expr))&&expr!=='')return Number(expr);
  if(expr==='NULL')return null;
  // Prefer exact prefixed match (e.g. 'l.name') before falling back to bare column ('name')
  if(expr in row)return row[expr];
  const col=expr.includes('.')?expr.split('.').pop():expr;
  if(col in row)return row[col];
  for(const k of Object.keys(row))if(k===col||k.endsWith('.'+col))return row[k];
  return undefined;
}

function evalCond(expr,row){
  expr=expr.trim();
  if(/\bIS\s+NOT\s+NULL\b/i.test(expr)){const c=expr.replace(/\s+IS\s+NOT\s+NULL/i,'').trim();const v=getCellVal(c,row);return v!==null&&v!==undefined;}
  if(/\bIS\s+NULL\b/i.test(expr)){const c=expr.replace(/\s+IS\s+NULL/i,'').trim();const v=getCellVal(c,row);return v===null||v===undefined;}
  const inM=expr.match(/^(.+?)\s+IN\s*\((.+)\)$/i);if(inM){const lv=getCellVal(inM[1].trim(),row);return inM[2].split(',').some(v=>String(unquote(v.trim()))===String(lv));}
  const btM=expr.match(/^(.+?)\s+BETWEEN\s+(.+?)\s+AND\s+(.+)$/i);if(btM){const v=getCellVal(btM[1].trim(),row);return v>=unquote(btM[2].trim())&&v<=unquote(btM[3].trim());}
  const likeM=expr.match(/^(.+?)\s+(NOT\s+)?LIKE\s+(.+)$/i);if(likeM){const isNot=!!likeM[2];const v=String(getCellVal(likeM[1].trim(),row)||'');const pat=unquote(likeM[3].trim()).replace(/%/g,'.*').replace(/_/g,'.');const m=new RegExp('^'+pat+'$','i').test(v);return isNot?!m:m;}
  const cmpM=expr.match(/^(.+?)\s*(!=|<>|>=|<=|>|<|=)\s*(.+)$/);
  if(cmpM){
    let lv=getCellVal(cmpM[1].trim(),row),op=cmpM[2],rv=getCellVal(cmpM[3].trim(),row);
    if(typeof rv==='string')rv=unquote(rv);
    const ln=Number(lv),rn=Number(rv);
    if(!isNaN(ln)&&!isNaN(rn)&&lv!==''&&rv!==''){lv=ln;rv=rn;}else{lv=String(lv??'');rv=String(rv??'');}
    if(op==='='||op==='==')return lv===rv;if(op==='!='||op==='<>')return lv!==rv;if(op==='>')return lv>rv;if(op==='<')return lv<rv;if(op==='>=')return lv>=rv;if(op==='<=')return lv<=rv;
  }
  return true;
}

function evalWhere(w,row){
  if(!w)return true;
  w=w.trim();
  if(w.startsWith('(')&&w.endsWith(')')){const inner=w.slice(1,-1);if(!inner.includes('('))w=inner;else{const d=inner.split('').reduce((a,c)=>a+(c==='('?1:c===')'?-1:0),0);if(d===0)w=inner;}}
  if(/\bUNION\b/i.test(w)||/^EXISTS\s*\(/i.test(w)||/^SELECT\b/i.test(w))return true;
  const tokens=[],ops=[];let depth=0,start=0;
  for(let i=0;i<w.length;i++){if(w[i]==='(')depth++;else if(w[i]===')')depth--;else if(depth===0){const rest=w.slice(i).toUpperCase();if(rest.startsWith(' AND ')){tokens.push(w.slice(start,i).trim());ops.push('AND');i+=4;start=i+1;}else if(rest.startsWith(' OR ')){tokens.push(w.slice(start,i).trim());ops.push('OR');i+=3;start=i+1;}}}
  tokens.push(w.slice(start).trim());
  const evalTok=(t,row)=>t.trim().startsWith('(')?evalWhere(t,row):evalCond(t,row);
  let result=evalTok(tokens[0],row);
  for(let i=1;i<tokens.length;i++){const v=evalTok(tokens[i],row);if(ops[i-1]==='AND')result=result&&v;else result=result||v;}
  return result;
}

function mergeRows(left,right,alias,table){const m={...left};for(const[k,v]of Object.entries(right)){m[`${alias||table}.${k}`]=v;if(!(k in m))m[k]=v;}return m;}

function applyJoins(rows,joins){
  let res=rows;
  for(const{type,table,alias,on}of joins){
    const rRows=store[table]||[];
    // Parse ON clause: primary join key = value, plus optional AND filters
    const andParts = on.split(/\bAND\b/i).map(p=>p.trim());
    const primaryOn = andParts[0];
    const extraFilters = andParts.slice(1);
    const onM=primaryOn.trim().match(/^(.+?)\s*=\s*(.+)$/);
    if(!onM){res=type==='LEFT'?res:[];continue;}
    const[,lKey,rKey]=onM;
    const newRes=[];
    for(const lr of res){
      const lv=getCellVal(lKey,lr);
      let matches=rRows.filter(r=>String(getCellVal(rKey,r)??'')=== String(lv??'')||String(getCellVal(rKey.split('.').pop(),r)??'')=== String(lv??''));
      // Apply extra AND filters (e.g. AND s.status = 'active')
      for(const filter of extraFilters){
        matches = matches.filter(r=>{
          const fm=filter.match(/^(.+?)\s*(=|!=|<>)\s*(.+)$/);
          if(!fm)return true;
          const col=getCellVal(fm[1].trim(),r)??getCellVal(fm[1].trim().split('.').pop(),r);
          const val=fm[3].startsWith("'")?fm[3].slice(1,-1):fm[3];
          if(fm[2]==='='||fm[2]==='==')return String(col)===String(val);
          return String(col)!==String(val);
        });
      }
      if(matches.length)matches.forEach(r=>newRes.push(mergeRows(lr,r,alias,table)));
      else if(type==='LEFT'){const empty={};for(const k of Object.keys(rRows[0]||{})){empty[`${alias||table}.${k}`]=null;if(!(k in lr))empty[k]=null;}newRes.push({...lr,...empty});}
    }
    res=newRes;
  }
  return res;
}

function splitCols(s){const p=[];let d=0,st=0;for(let i=0;i<s.length;i++){if(s[i]==='(')d++;else if(s[i]===')')d--;else if(s[i]===','&&d===0){p.push(s.slice(st,i).trim());st=i+1;}}p.push(s.slice(st).trim());return p;}

function projectRow(row,cols){
  if(cols.trim()==='*')return{...row};
  const res={};
  for(let col of splitCols(cols)){
    col=col.trim();
    const asM=col.match(/^(.+?)\s+[Aa][Ss]\s+(\w+)$/);
    if(asM){res[asM[2]]=getCellVal(asM[1].trim(),row);}
    else if(col==='*'||col.endsWith('.*')){Object.assign(res,row);}
    else{const k=col.includes('.')?col.split('.').pop():col;res[k]=getCellVal(col,row);}
  }
  return res;
}

function applyGroupBy(rows,gbStr,selCols){
  const gCols=gbStr.split(',').map(c=>c.trim()).map(c=>c.includes('.')?c.split('.').pop():c);
  const groups=new Map();
  for(const row of rows){const key=gCols.map(c=>String(row[c]??'')).join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
  return Array.from(groups.values()).map(gr=>{
    // Build result object — applyGroupBy owns full projection so projectRow isn't called again
    const res={};
    for(let col of splitCols(selCols)){
      col=col.trim();
      if(col==='*'||col.endsWith('.*')){Object.assign(res,gr[0]);continue;}
      const asM=col.match(/\s+[Aa][Ss]\s+(\w+)$/);const alias=asM?asM[1]:null;
      const expr=alias?col.replace(/\s+[Aa][Ss]\s+\w+$/,'').trim():col;
      const outKey=alias||(expr.includes('.')?expr.split('.').pop():expr);
      if(/^SUM\s*\(/i.test(expr)){const i=expr.replace(/^SUM\s*\(/i,'').slice(0,-1);res[outKey]=gr.reduce((s,r)=>s+Number(getCellVal(i,r)||0),0);}
      else if(/^COUNT\s*\(\s*\*\s*\)/i.test(expr)){res[outKey]=gr.length;}
      else if(/^COUNT\s*\(/i.test(expr)){const i=expr.replace(/^COUNT\s*\(/i,'').slice(0,-1);res[outKey]=gr.filter(r=>getCellVal(i,r)!=null).length;}
      else if(/^AVG\s*\(/i.test(expr)){const i=expr.replace(/^AVG\s*\(/i,'').slice(0,-1);const vs=gr.map(r=>Number(getCellVal(i,r)||0));res[outKey]=vs.reduce((a,b)=>a+b,0)/(vs.length||1);}
      else if(/^MAX\s*\(/i.test(expr)){const i=expr.replace(/^MAX\s*\(/i,'').slice(0,-1);const vs=gr.map(r=>getCellVal(i,r)).filter(v=>v!=null);res[outKey]=vs.reduce((a,b)=>a>b?a:b,vs[0]??null);}
      else if(/^MIN\s*\(/i.test(expr)){const i=expr.replace(/^MIN\s*\(/i,'').slice(0,-1);const vs=gr.map(r=>getCellVal(i,r)).filter(v=>v!=null);res[outKey]=vs.reduce((a,b)=>a<b?a:b,vs[0]??null);}
      else if(/^GROUP_CONCAT\s*\(/i.test(expr)){
        // Parse: GROUP_CONCAT(DISTINCT expr ORDER BY x SEPARATOR 'sep')
        let gcInner=expr.replace(/^GROUP_CONCAT\s*\(/i,'').slice(0,-1);
        // Extract separator
        const gcSepM=gcInner.match(/\s+SEPARATOR\s+(['"]?)(.+?)\1\s*$/i);
        const gcSep=gcSepM?gcSepM[2]:',';
        gcInner=gcInner.replace(/\s+SEPARATOR\s+.+$/i,'').trim();
        // Strip DISTINCT
        const gcDistinct=/^DISTINCT\s+/i.test(gcInner);
        gcInner=gcInner.replace(/^DISTINCT\s+/i,'').trim();
        // Strip ORDER BY
        gcInner=gcInner.replace(/\s+ORDER\s+BY\s+.+$/i,'').trim();
        let vs=gr.map(r=>getCellVal(gcInner,r)).filter(v=>v!=null&&v!==undefined&&v!=='');
        if(gcDistinct)vs=[...new Set(vs)];
        res[outKey]=vs.length?vs.join(gcSep):null;
      }
      else{res[outKey]=getCellVal(expr,gr[0]);}
    }
    return res;
  });
}

function applySelect(rows,selStr,gbStr){
  // When GROUP BY is present, applyGroupBy handles full projection — return directly
  if(gbStr)return applyGroupBy(rows,gbStr,selStr);
  if(selStr.trim()==='*')return rows;
  const hasAgg=/\b(SUM|COUNT|AVG|MAX|MIN|GROUP_CONCAT)\s*\(/i.test(selStr);
  if(hasAgg){
    const res={};
    for(let col of splitCols(selStr)){
      col=col.trim();const asM=col.match(/\s+[Aa][Ss]\s+(\w+)$/);const alias=asM?asM[1]:null;const expr=alias?col.replace(/\s+[Aa][Ss]\s+\w+$/,'').trim():col;
      if(/^COUNT\s*\(\s*\*\s*\)/i.test(expr))res[alias||'COUNT(*)']=rows.length;
      else if(/^COUNT\s*\(/i.test(expr)){const i=expr.replace(/^COUNT\s*\(/i,'').slice(0,-1);res[alias||'count']=rows.filter(r=>getCellVal(i,r)!=null).length;}
      else if(/^COALESCE\s*\(SUM/i.test(expr)||/^SUM\s*\(/i.test(expr)){const i=expr.replace(/^(?:COALESCE\s*\()?SUM\s*\(/i,'').replace(/\)\s*,\s*0\s*\)$/,'').replace(/\)$/,'');res[alias||'sum']=rows.reduce((s,r)=>s+Number(getCellVal(i,r)||0),0);}
      else if(/^AVG\s*\(/i.test(expr)){const i=expr.replace(/^AVG\s*\(/i,'').slice(0,-1);const vs=rows.map(r=>Number(getCellVal(i,r)||0));res[alias||'avg']=vs.length?vs.reduce((a,b)=>a+b,0)/vs.length:0;}
      else if(/^MAX\s*\(/i.test(expr)){const i=expr.replace(/^MAX\s*\(/i,'').slice(0,-1);const vs=rows.map(r=>getCellVal(i,r)).filter(v=>v!=null);res[alias||'max']=vs.length?vs.reduce((a,b)=>a>b?a:b):null;}
      else res[alias||expr.split('.').pop()]=rows.length>0?getCellVal(expr,rows[0]):null;
    }
    return[res];
  }
  return rows.map(row=>projectRow(row,selStr));
}

function parseFrom(str){
  str=str.trim();
  let limit;const limM=str.match(/\bLIMIT\s+(\d+)\s*$/i);if(limM){limit=Number(limM[1]);str=str.slice(0,str.lastIndexOf(limM[0])).trim();}
  let orderBy;const ordM=str.match(/\bORDER\s+BY\s+(.+?)(?:\s*$)/is);if(ordM){orderBy=ordM[1].trim();str=str.slice(0,str.search(/\bORDER\s+BY\b/i)).trim();}
  let groupBy;const grpM=str.match(/\bGROUP\s+BY\s+(.+?)(?:\s+ORDER\b|\s+HAVING\b|$)/is);if(grpM){groupBy=grpM[1].trim();str=str.slice(0,str.search(/\bGROUP\s+BY\b/i)).trim();}
  let where;const whrM=str.match(/\bWHERE\s+(.+?)(?:\s+GROUP\b|\s+ORDER\b|\s+LIMIT\b|$)/is);if(whrM){where=whrM[1].trim();str=str.slice(0,str.search(/\bWHERE\b/i)).trim();}
  const joins=[];const jRe=/\b(LEFT\s+(?:OUTER\s+)?|INNER\s+|RIGHT\s+)?JOIN\s+(\w+)\s+(?:(?:AS\s+)?(\w+)\s+)?ON\s+(.+?)(?=\b(?:LEFT|INNER|RIGHT|JOIN|WHERE|GROUP|ORDER|LIMIT)|$)/gi;let jM;
  while((jM=jRe.exec(str))!==null){const jt=(jM[1]||'').trim().toUpperCase().startsWith('LEFT')?'LEFT':'INNER';joins.push({type:jt,table:jM[2],alias:jM[3]||jM[2],on:jM[4].trim()});}
  str=str.replace(/\b(?:LEFT\s+(?:OUTER\s+)?|INNER\s+|RIGHT\s+)?JOIN\s+.+/gi,'').trim();
  const tM=str.match(/^(\w+)(?:\s+(?:AS\s+)?(\w+))?$/i);
  return{mainTable:tM?tM[1]:str.split(/\s+/)[0],mainAlias:tM?tM[2]:null,joins,where,groupBy,orderBy,limit};
}

function execSelect(sql){
  sql=sql.replace(/\r?\n/g,' ').replace(/\s+/g,' ').trim();
  if(/\bUNION\b/i.test(sql)){const pts=sql.split(/\bUNION\b/i);const res=[];for(const p of pts){try{res.push(...execSelect(p.trim())[0]);}catch(e){}}return[res,[]];}
  const m=sql.match(/^SELECT\s+(DISTINCT\s+)?(.+?)\s+FROM\s+(.+)$/is);
  if(!m)return[[{1:1}],[]];
  const distinct=!!m[1],selCols=m[2].trim(),fromClause=m[3].trim();
  const{mainTable,mainAlias,joins,where,groupBy,orderBy,limit}=parseFrom(fromClause);
  let rows=(store[mainTable]||[]).map(r=>{const row={...r};if(mainAlias)for(const k of Object.keys(r))row[`${mainAlias}.${k}`]=r[k];return row;});
  if(joins.length)rows=applyJoins(rows,joins);
  if(where)rows=rows.filter(r=>evalWhere(where,r));
  rows=applySelect(rows,selCols,groupBy||null);
  if(distinct){const seen=new Set();rows=rows.filter(r=>{const k=JSON.stringify(r);if(seen.has(k))return false;seen.add(k);return true;});}
  if(orderBy){const pts=orderBy.split(',').map(p=>{const om=p.trim().match(/^(.+?)\s+(ASC|DESC)$/i);return om?{col:om[1].trim(),dir:om[2].toUpperCase()}:{col:p.trim(),dir:'ASC'};});rows.sort((a,b)=>{for(const{col,dir}of pts){const cn=col.includes('.')?col.split('.').pop():col;const av=a[cn]??getCellVal(col,a),bv=b[cn]??getCellVal(col,b),d=dir==='DESC'?-1:1;if(av<bv||(av===null&&bv!==null))return-1*d;if(av>bv||(av!==null&&bv===null))return 1*d;}return 0;});}
  if(limit!==undefined)rows=rows.slice(0,Number(limit));
  return[rows,[]];
}

function execInsert(sql,params){
  sql=sql.replace(/\r?\n/g,' ').replace(/\s+/g,' ').trim();
  const dupM=sql.match(/^INSERT\s+INTO\s+(\w+)\s*\((.+?)\)\s*VALUES\s*\((.+?)\)\s*ON\s+DUPLICATE\s+KEY\s+UPDATE\s+(.+)$/i);
  if(dupM){
    const[,table,colsStr,valsStr,updStr]=dupM;
    const cols=colsStr.split(',').map(c=>c.trim()),vals=splitSQL(valsStr);
    const newRow={};cols.forEach((c,i)=>{newRow[c]=unquoteSQL(vals[i]);});
    const rows=getTable(table);
    let existing=null;
    const ufs=['email','username','student_id','teacher_id','staff_id'];
    for(const uf of ufs){if(newRow[uf]!=null){existing=rows.find(r=>String(r[uf])===String(newRow[uf]));if(existing)break;}}
    if(!existing&&newRow.class_id&&newRow.subject_id)existing=rows.find(r=>String(r.class_id)===String(newRow.class_id)&&String(r.subject_id)===String(newRow.subject_id));
    if(!existing&&newRow.teacher_id&&newRow.subject_id&&newRow.class_id)existing=rows.find(r=>String(r.teacher_id)===String(newRow.teacher_id)&&String(r.subject_id)===String(newRow.subject_id)&&String(r.class_id)===String(newRow.class_id));
    if(!existing&&newRow.student_id&&newRow.subject_id&&newRow.exam_id)existing=rows.find(r=>String(r.student_id)===String(newRow.student_id)&&String(r.subject_id)===String(newRow.subject_id)&&String(r.exam_id)===String(newRow.exam_id));
    if(!existing&&newRow.staff_id)existing=rows.find(r=>String(r.staff_id)===String(newRow.staff_id));
    if(existing){
      for(const part of updStr.split(',').map(p=>p.trim())){const um=part.match(/^(\w+)\s*=\s*(.+)$/);if(!um)continue;const[,col,vs]=um;if(/VALUES\s*\((\w+)\)/i.test(vs)){const sc=vs.match(/VALUES\s*\((\w+)\)/i)[1];existing[col]=newRow[sc];}else if(/balance\s*-/i.test(vs)){existing[col]=(Number(existing[col])||0)-(Number(params?.[0])||0);}else{existing[col]=vs==='NULL'?null:isNaN(Number(vs))?unquote(vs):Number(vs);}}
      return[{insertId:existing.id||0,affectedRows:1,changedRows:1},[]];
    }
    const id=nextId(table);newRow.id=id;if(!newRow.created_at)newRow.created_at=nowStr();rows.push(newRow);
    return[{insertId:id,affectedRows:1},[]];
  }
  const m=sql.match(/^INSERT\s+INTO\s+(\w+)\s*\((.+?)\)\s*VALUES\s*\((.+?)\)$/i);
  if(!m)return[{insertId:0,affectedRows:0},[]];
  const[,table,colsStr,valsStr]=m;
  const cols=colsStr.split(',').map(c=>c.trim()),vals=splitSQL(valsStr);
  const row={};
  cols.forEach((c,i)=>{row[c]=unquoteSQL(vals[i]);});
  const id=nextId(table);row.id=id;if(!row.created_at)row.created_at=nowStr();
  getTable(table).push(row);
  return[{insertId:id,affectedRows:1},[]];
}

function execUpdate(sql){
  const m=sql.replace(/\r?\n/g,' ').replace(/\s+/g,' ').trim().match(/^UPDATE\s+(\w+)\s+SET\s+(.+?)\s+WHERE\s+(.+)$/is);
  if(!m)return[{affectedRows:0},[]];
  const[,table,setPart,where]=m;
  const items=[];let d=0,st=0;
  for(let i=0;i<setPart.length;i++){if(setPart[i]==='(')d++;else if(setPart[i]===')')d--;else if(setPart[i]===','&&d===0){items.push(setPart.slice(st,i).trim());st=i+1;}}
  items.push(setPart.slice(st).trim());
  let aff=0;
  for(const row of getTable(table)){if(evalWhere(where,row)){for(const item of items){const sm=item.match(/^(\w+)\s*=\s*(.+)$/);if(!sm)continue;const[,col,v]=sm;if(v==='NOW()'||v==='CURRENT_TIMESTAMP')row[col]=nowStr();else if(v==='CURRENT_DATE()'||v==='CURRENT_DATE')row[col]=new Date().toISOString().slice(0,10);else row[col]=v==='NULL'?null:v.startsWith("'")?unquote(v):isNaN(Number(v))?v:Number(v);}row.updated_at=nowStr();aff++;}}
  return[{affectedRows:aff,changedRows:aff},[]];
}

function execDelete(sql){
  const m=sql.replace(/\r?\n/g,' ').replace(/\s+/g,' ').trim().match(/^DELETE\s+FROM\s+(\w+)\s+WHERE\s+(.+)$/is);
  if(!m)return[{affectedRows:0},[]];
  const[,table,where]=m;const rows=getTable(table);const before=rows.length;
  store[table]=rows.filter(r=>!evalWhere(where,r));
  return[{affectedRows:before-store[table].length},[]];
}

function query(sql,params=[]){
  const q=interpolate(sql,params).replace(/\r?\n/g,' ').replace(/\s+/g,' ').trim();
  const up=q.toUpperCase().trimStart();
  try{
    if(/^(START\s+TRANSACTION|BEGIN|COMMIT|ROLLBACK|SET\s)/i.test(q))return Promise.resolve([{affectedRows:0},[]]);
    if(up.startsWith('SELECT'))return Promise.resolve(execSelect(q));
    if(up.startsWith('INSERT'))return Promise.resolve(execInsert(q,params));
    if(up.startsWith('UPDATE'))return Promise.resolve(execUpdate(q));
    if(up.startsWith('DELETE'))return Promise.resolve(execDelete(q));
    return Promise.resolve([[],[]]);
  }catch(e){console.error('DB err:',e.message,'\nSQL:',q.slice(0,150));return Promise.reject(e);}
}

const db={query,execute:query,getConnection:()=>Promise.resolve({release:()=>{},query,execute:query}),promise:()=>({query,execute:query})};

// ─── Additional tables required by spec ─────────────────────────────────────
// Initialise empty tables that routes expect to exist
function initExtraTables() {
  if (!store.audit_log) store.audit_log = [];
  if (!store.undo_log) store.undo_log = [];
  if (!store.record_locks) store.record_locks = [];
  if (!store.sync_log) store.sync_log = [];

  // ─── Seed required reference data ────────────────────────────────────────
  // Grades table (Ghana A1-F9 system)
  if (!store.grades || !store.grades.length) {
    store.grades = [
      {id:1,grade:'A1',min_score:80,max_score:100,remark:'Excellent'},
      {id:2,grade:'B2',min_score:70,max_score:79.99,remark:'Very Good'},
      {id:3,grade:'B3',min_score:65,max_score:69.99,remark:'Good'},
      {id:4,grade:'C4',min_score:60,max_score:64.99,remark:'Credit'},
      {id:5,grade:'C5',min_score:55,max_score:59.99,remark:'Credit'},
      {id:6,grade:'C6',min_score:50,max_score:54.99,remark:'Credit'},
      {id:7,grade:'D7',min_score:45,max_score:49.99,remark:'Pass'},
      {id:8,grade:'E8',min_score:40,max_score:44.99,remark:'Pass'},
      {id:9,grade:'F9',min_score:0, max_score:39.99,remark:'Fail'},
    ];
  }

  // Staff categories
  if (!store.staff_categories || !store.staff_categories.length) {
    store.staff_categories = [
      {id:1,name:'Teacher'},{id:2,name:'Admin'},{id:3,name:'Finance'},
      {id:4,name:'Janitor/Cleaner'},{id:5,name:'Security/Gateman'},
      {id:6,name:'Cook/Caterer'},{id:7,name:'Support Staff'},
    ];
  }

  // Active academic year and terms
  if (!store.academic_years || !store.academic_years.length) {
    store.academic_years = [{id:1,name:'2025/2026',start_date:'2025-09-01',end_date:'2026-07-31',is_active:true,created_at:new Date().toISOString()}];
  }
  if (!store.terms || !store.terms.length) {
    store.terms = [
      {id:1,academic_year_id:1,name:'Term 1',start_date:'2025-09-01',end_date:'2025-12-20',is_active:false,created_at:new Date().toISOString()},
      {id:2,academic_year_id:1,name:'Term 2',start_date:'2026-01-13',end_date:'2026-04-10',is_active:false,created_at:new Date().toISOString()},
      {id:3,academic_year_id:1,name:'Term 3',start_date:'2026-05-01',end_date:'2026-07-31',is_active:true,created_at:new Date().toISOString()},
    ];
  }

  // Admission items catalogue
  if (!store.admission_items || !store.admission_items.length) {
    store.admission_items = [
      {id:1,level_id:1,item_name:'School Uniform (2 sets)',price:120.00,is_active:true,created_at:new Date().toISOString()},
      {id:2,level_id:1,item_name:'School Bag',price:85.00,is_active:true,created_at:new Date().toISOString()},
      {id:3,level_id:1,item_name:'Textbook Set',price:200.00,is_active:true,created_at:new Date().toISOString()},
      {id:4,level_id:1,item_name:'Exercise Books (12)',price:48.00,is_active:true,created_at:new Date().toISOString()},
      {id:5,level_id:2,item_name:'School Uniform (2 sets)',price:130.00,is_active:true,created_at:new Date().toISOString()},
      {id:6,level_id:2,item_name:'School Bag',price:90.00,is_active:true,created_at:new Date().toISOString()},
      {id:7,level_id:2,item_name:'Textbook Set',price:250.00,is_active:true,created_at:new Date().toISOString()},
      {id:8,level_id:3,item_name:'School Uniform (2 sets)',price:150.00,is_active:true,created_at:new Date().toISOString()},
      {id:9,level_id:3,item_name:'Textbook Set (JHS)',price:320.00,is_active:true,created_at:new Date().toISOString()},
    ];
  }

  // System settings (replaces our basic settings table)
  if (!store.system_settings || !store.system_settings.length) {
    store.system_settings = [
      {key:'school_name',value:'SchoolERP Academy',description:'Official school name'},
      {key:'school_address',value:'123 Education Lane, Accra, Ghana'},
      {key:'school_phone',value:'+233 30 123 4567'},
      {key:'school_email',value:'admin@school.edu.gh'},
      {key:'currency',value:'GHS'},
      {key:'currency_symbol',value:'GHS'},
      {key:'current_term',value:'Term 3'},
      {key:'current_academic_year',value:'2025/2026'},
      {key:'sms_enabled',value:'false'},
      {key:'email_enabled',value:'false'},
      {key:'session_timeout_minutes',value:'60'},
      {key:'theme',value:'dark'},
      {key:'logo',value:''},
    ];
  }

  // Seed guardians from students (link guardian_name/phone)
  if (!store.guardians || !store.guardians.length) {
    store.guardians = (store.students||[]).map((s,i) => ({
      id: i+1, student_id: s.id,
      full_name: s.guardian_name || ('Guardian of '+s.first_name),
      relationship: i%2===0?'Father':'Mother',
      phone: s.guardian_phone || s.phone || '0244000000',
      email: s.email || null, address: s.address || null,
      created_at: new Date().toISOString()
    }));
  }

  if (!store.backup_log) store.backup_log = [];
  if (!store.pdf_log) store.pdf_log = [];
  if (!store.academic_years) store.academic_years = [];
  if (!store.terms) store.terms = [];
  if (!store.grades) store.grades = [];
  if (!store.guardians) store.guardians = [];
  if (!store.fee_discounts) store.fee_discounts = [];
  if (!store.budgets) store.budgets = [];
  if (!store.invoices) store.invoices = [];
  if (!store.admission_items) store.admission_items = [];
  if (!store.notifications) store.notifications = [];
  if (!store.next_term_fee_notice) store.next_term_fee_notice = [];
  if (!store.system_settings) store.system_settings = [];
  if (!store.staff_categories) store.staff_categories = [];
  if (!store.staff_attendance) store.staff_attendance = [];
  if (!store.leave_requests) store.leave_requests = [];
  if (!store.appraisals) store.appraisals = [];
  if (!store.disciplinary_records) store.disciplinary_records = [];
  if (!store.staff_documents) store.staff_documents = [];
  if (!store.import_log) store.import_log = [];
  if (!store.pdf_log) store.pdf_log = [];
  if (!store.academic_years) store.academic_years = [];
  if (!store.terms) store.terms = [];
  if (!store.grades) store.grades = [];
  if (!store.guardians) store.guardians = [];
  if (!store.fee_discounts) store.fee_discounts = [];
  if (!store.budgets) store.budgets = [];
  if (!store.invoices) store.invoices = [];
  if (!store.admission_items) store.admission_items = [];
  if (!store.notifications) store.notifications = [];
  if (!store.next_term_fee_notice) store.next_term_fee_notice = [];
  if (!store.system_settings) store.system_settings = [];
  if (!store.staff_categories) store.staff_categories = [];
  if (!store.staff_attendance) store.staff_attendance = [];
  if (!store.leave_requests) store.leave_requests = [];
  if (!store.appraisals) store.appraisals = [];
  if (!store.disciplinary_records) store.disciplinary_records = [];
  if (!store.staff_documents) store.staff_documents = [];
  if (!store.class_positions) store.class_positions = [];
  if (!store.report_card_remarks) store.report_card_remarks = [];
  if (!store.settings) {
    store.settings = [
      { key: 'school_name',            value: 'SchoolERP Academy',    description: 'Official school name' },
      { key: 'school_address',         value: '123 Education Lane, Accra, Ghana', description: 'School address' },
      { key: 'school_phone',           value: '+233 30 123 4567',     description: 'School phone number' },
      { key: 'school_email',           value: 'admin@school.edu.gh',  description: 'School email address' },
      { key: 'current_term',           value: 'Third Term',           description: 'Active academic term' },
      { key: 'current_academic_year',  value: '2025-2026',            description: 'Active academic year' },
      { key: 'term_start_date',        value: '2026-01-13',           description: 'Term start date' },
      { key: 'term_end_date',          value: '2026-07-31',           description: 'Term end date' },
      { key: 'result_class_score_max', value: '40',                   description: 'Max marks for class/continuous assessment' },
      { key: 'result_exam_score_max',  value: '60',                   description: 'Max marks for end-of-term exam' },
      { key: 'result_total_max',       value: '100',                  description: 'Total maximum marks' },
      { key: 'result_pass_mark',       value: '50',                   description: 'Minimum passing score' },
      { key: 'grading_system',         value: 'A1-F9',                description: 'Active grading system identifier' },
      { key: 'currency',               value: 'GHS',                  description: 'Currency code' },
      { key: 'timezone',               value: 'Africa/Accra',         description: 'Server timezone' },
    ];
  }
}
initExtraTables();

seed().catch(console.error);
module.exports=db;
