'use client'
import {useState} from 'react'
import {BookOpen, CalendarDays, ChevronDown, CheckCheck, ClipboardCheck, ClipboardList, DoorOpen, GraduationCap, Layers, LayoutDashboard, LogOut, Menu, NotebookPen, Users, X, ChartNoAxesCombined} from 'lucide-react'
import { AdminReport, Master } from './admin'
import { Approval, Krs, LecturerClass, LecturerReport, Schedule, StudentRead } from './academic'
import { api, Badge, Brand, Choice, Notice, Panel, days, roleName, scheduleCols, Table, Title, useData, withQuery } from './ui'

const menus={
  admin:[
    ['Portal',[['dashboard','Ringkasan',LayoutDashboard]]],
    ['Data akademik',[['mahasiswa','Mahasiswa',GraduationCap],['dosen','Dosen',Users],['mata-kuliah','Mata Kuliah',BookOpen],['semester','Semester',Layers],['kelas','Kelas',DoorOpen],['jadwal','Jadwal',CalendarDays]]],
    ['Pemantauan',[['krs','Rekap KRS',ClipboardList],['laporan','Laporan Aktivitas',ChartNoAxesCombined]]],
  ],
  dosen:[
    ['Portal',[['dashboard','Ringkasan',LayoutDashboard],['jadwal','Jadwal Mengajar',CalendarDays]]],
    ['Perkuliahan',[['kelas','Kelas Saya',DoorOpen],['persetujuan','Persetujuan KRS',ClipboardCheck],['presensi','Presensi Kelas',CheckCheck],
      ['nilai','Nilai Kelas',NotebookPen],['laporan','Laporan Aktivitas',ChartNoAxesCombined]]],
  ],
  mahasiswa:[
    ['Portal',[['dashboard','Ringkasan',LayoutDashboard],['jadwal','Jadwal Kuliah',CalendarDays]]],
    ['Perkuliahan',[['krs','KRS',ClipboardList],['presensi','Presensi Saya',CheckCheck],['khs','KHS',GraduationCap],['laporan','Laporan Aktivitas',ChartNoAxesCombined]]],
  ],
}
function StatCards({items}) {
  const marks=[GraduationCap,Users,BookOpen,DoorOpen]
  return <div className="stats">{items.map(([label,value],i)=>{
    const Icon=marks[i]
    return <div className="stat" key={label}><div className="stat-icon"><Icon size={19}/></div><strong>{value??'—'}</strong><span>{label}</span></div>
  })}</div>
}
function Hero({semester,title,icon:Icon=CalendarDays}) {
  return <section className="hero">
    <div><span className="eyebrow">{title}</span><h2>{semester?.nama??'Semester akademik'}</h2>
      <p>{semester?'Periode KRS '+semester.krs_mulai+' hingga '+semester.krs_selesai:'Semester aktif belum tersedia.'}</p></div>
    <div className="hero-emblem" aria-hidden="true"><Icon size={25}/></div>
  </section>
}
function StudentSummary({data,select}) {
  const sks=data?.ringkasan?.sks??0
  const timetable=data?.jadwal??[]
  return <div className="student-split">
    <Panel title="Rencana Studi" action={<Badge status={data?.ringkasan?.status??'draf'}/>}>
      <div className="progress-meta"><strong>{sks} / 24 SKS</strong><button className="btn" onClick={()=>select('krs')}>Buka KRS</button></div>
      <div className="progress-track" role="meter" aria-label="SKS di KRS" aria-valuemin={0} aria-valuemax={24} aria-valuenow={Math.min(sks,24)}>
        <span style={{width:Math.min(sks/24*100,100)+'%'}}/></div>
    </Panel>
    <Panel title="Jadwal dalam Sepekan" action={<button className="btn" onClick={()=>select('jadwal')}>Lihat jadwal</button>}>
      <div className="week-grid">{days.map((day,index)=>{
        const quantity=timetable.filter(row=>row.hari===index+1).length
        return <span key={day} className={quantity?'has-class':''} aria-label={day+', '+quantity+' kelas'}>{day.slice(0,3)}<strong>{quantity||'–'}</strong></span>
      })}</div>
    </Panel>
  </div>
}
function AdminHome({select}) {
  const summary=useData('/api/admin/dashboard')
  const semesters=useData('/api/admin/semester')
  const report=useData('/api/admin/laporan')
  const s=summary.data
  return <><Title title="Ringkasan Akademik" detail="Lihat semester aktif, data akademik, dan aktivitas kelas."/>
    <Hero semester={semesters.data?.find(r=>r.aktif)} title="SEMESTER AKTIF" icon={Layers}/>
    <Notice error={summary.error||report.error||semesters.error} loading={summary.loading||report.loading||semesters.loading}/>
    <StatCards items={ [['Mahasiswa',s?.mahasiswa],['Dosen',s?.dosen],['Mata kuliah',s?.mata_kuliah],['Kelas aktif',s?.kelas]]}/>
    <Panel title="Aktivitas kelas" action={<button className="btn" onClick={()=>select('laporan')}>Lihat laporan</button>}>
      <Table rows={report.data?.slice(0,7)??[]} cols={ [['kode','Kode'],['mata_kuliah','Mata kuliah'],['dosen','Dosen'],['peserta','Peserta'],['pertemuan','Pertemuan'],['nilai_terbit','Nilai terbit']]}/>
    </Panel></>
}
function Academic({section,role,select}) {
  const [choice,setChoice]=useState('')
  const initial=useData('/api/academic/dashboard')
  const selected=useData(withQuery('/api/academic/dashboard','semester_id',choice))
  const view=choice?selected.data:initial.data
  const semester=initial.data?.semester.find(row=>String(row.id)===String(choice||initial.data?.semester_id))
  const key=section+':'+semester?.id
  const student=role==='mahasiswa'
  const approvals=useData(!student&&section==='dashboard'?withQuery('/api/academic/krs/persetujuan','semester_id',semester?.id):null)
  return <>
    <div className="toolbar"><Choice label="Semester" value={semester?.id} options={(initial.data?.semester??[]).map(row=>[row.id,row.nama])} onChange={setChoice}/></div>
    <Notice error={initial.error||selected.error} loading={initial.loading||selected.loading}/>
    {section==='dashboard'&&<>
      <Title title={student?'Ringkasan Mahasiswa':'Ringkasan Dosen'} detail="Pantau kegiatan perkuliahan pada semester pilihan."/>
      <Hero semester={semester} title={semester?.buka?'PERIODE KRS TERBUKA':'KALENDER AKADEMIK'}/>
      {student ? <StudentSummary data={view} select={select}/> : <>
        <Notice error={approvals.error}/>
        <StatCards items={ [['Kelas diampu',view?.ringkasan.kelas],['Jadwal mengajar',view?.jadwal.length],
          ['KRS menunggu',approvals.data?.filter(row=>row.status==='diajukan').length]]}/>
      </>}
      <Panel title={student?'Jadwal Kuliah':'Jadwal Mengajar'}><Table rows={view?.jadwal??[]} cols={scheduleCols}/></Panel>
    </>}
    {section==='jadwal'&&<Schedule data={view?.jadwal}/>}
    {section==='krs'&&<Krs key={key} semester={semester}/>}
    {section==='persetujuan'&&<Approval key={key} semesterId={semester?.id}/>}
    {student&&['khs','presensi','laporan'].includes(section)&&<StudentRead key={key} type={section} semesterId={semester?.id}/>}
    {!student&&['kelas','presensi','nilai'].includes(section)&&<LecturerClass key={key} type={section} semesterId={semester?.id}/>}
    {!student&&section==='laporan'&&<LecturerReport key={key} semesterId={semester?.id}/>}
  </>
}
export default function Portal({role,user}) {
  const [section,select]=useState('dashboard'),[open,toggle]=useState(false),[error,setError]=useState('')
  const student=role==='mahasiswa'
  async function logout() {
    try { await api('/api/auth/logout','POST'); window.location.replace('/login') }
    catch(e){setError(e.message)}
  }
  const navButton=([key,label,Icon])=><button key={key} className="nav-button" aria-current={section===key?'page':undefined}
    onClick={()=>{select(key);toggle(false)}}><Icon size={16}/>{label}</button>
  const account=<div className="account"><div className="avatar" aria-hidden="true">{user.nama[0].toUpperCase()}</div>
    <div className="account-text"><strong>{user.nama}</strong><small>{roleName[role]}</small></div>
    <button className="btn" onClick={logout} aria-label="Keluar"><LogOut size={15}/></button></div>
  const menu=<button className="btn mobile" aria-label="Buka menu" aria-expanded={open} aria-controls="akasia-navigation"
    onClick={()=>toggle(!open)}><Menu size={17}/></button>
  return <div className={'shell portal-'+role+(student?' student-shell':'')}>
    {!student&&<aside className={'sidebar'+(open?' open':'')} id="akasia-navigation">
      <div className="side-brand"><Brand/></div>
      <div className="side-account"><span>{user.nama}</span><span className="side-role">{roleName[role]}</span></div>
      <button className="btn mobile" aria-label="Tutup menu" onClick={()=>toggle(false)}><X size={16}/>Tutup</button>
      {menus[role].map(([label,items])=><nav aria-label={label} key={label}><div className="nav-label">{label}</div>{items.map(navButton)}</nav>)}
      <button className="side-exit" onClick={logout}><LogOut size={16}/> Keluar</button>
    </aside>}
    <div>
      {student
        ? <header className="student-header">
          <div className="student-head">
            <div className="actions">{menu}<Brand/></div>
            <nav className={'student-campus-nav'+(open?' open':'')} id="akasia-navigation" aria-label="Portal mahasiswa">
              {menus[role].flatMap(([,items])=>items.map(navButton))}
            </nav>
            <details className="profile-pill">
              <summary><span className="avatar" aria-hidden="true">{user.nama[0].toUpperCase()}</span><span>{user.nama}</span><ChevronDown size={14}/></summary>
              <div className="profile-menu"><strong>{user.nama}</strong><small>Mahasiswa</small><button className="btn danger" onClick={logout}><LogOut size={15}/>Keluar</button></div>
            </details>
          </div>
        </header>
        : <header className="top">{menu}<span className="muted">Akasia / {roleName[role]}</span>{account}</header>}
      <main className="content"><Notice error={error}/>
        {role==='admin' ? section==='dashboard'?<AdminHome select={select}/>:['krs','laporan'].includes(section)?<AdminReport key={section} type={section}/>:<Master key={section} type={section}/>
          : <Academic role={role} section={section} select={select}/>}
      </main>
    </div>
  </div>
}
