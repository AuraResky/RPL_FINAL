'use client'
import {useState} from 'react'
import { Badge, Choice, courseCols, Modal, Notice, Panel, scheduleCols, Table, Title, useData, useWrite, withQuery } from './ui'

const root='/api/academic/'
const path=(route,semester)=>withQuery(root+route,'semester_id',semester)
const people=[['nim','NIM'],['nama','Mahasiswa']]
export function Krs({semester}) {
  const [confirm,ask]=useState(false)
  const w=useWrite()
  const info=useData(path('krs/status',semester?.id),w.rev)
  const enrolled=useData(path('krs',semester?.id),w.rev)
  const courses=useData(path('kelas',semester?.id),w.rev)
  const krs=info.data
  const editable=semester?.buka&&['draf','ditolak'].includes(krs?.status)
  return <><Title title="Kartu Rencana Studi" detail="Pilih kelas yang sesuai program studi, lalu ajukan ke dosen wali."/>
    <Notice error={info.error || enrolled.error || courses.error}
      loading={info.loading || enrolled.loading || courses.loading}/>
    {(w.notice.error || w.notice.message) && (
      <div className={w.notice.error ? 'krs-toast krs-toast-error' : 'krs-toast'}
        role={w.notice.error ? 'alert' : 'status'}>
        <strong>{w.notice.error ? 'KRS tidak berhasil diperbarui' : 'KRS diperbarui'}</strong>
        <p>{w.notice.error || w.notice.message}</p>
      </div>
    )}
    <Panel title="Pilihan KRS" action={<div className="actions"><Badge status={krs?.status??'draf'}/>
      <span className="badge">{krs?.sks??0} / 24 SKS</span><button className="btn primary" disabled={!editable||!krs?.sks||w.working} onClick={()=>ask(true)}>Ajukan KRS</button></div>}>
      {krs?.wali&&<p className="muted">Dosen wali {krs.wali}</p>}
      {krs?.catatan&&<Notice message={krs.catatan}/>}
      {confirm&&<div className="sheet"><h3>Kunci pilihan dan ajukan KRS?</h3><div className="actions">
        <button className="btn primary" disabled={w.working} onClick={async()=>{if(await w.save(root+'krs/ajukan','POST',{semester_id:semester.id},'KRS terkunci dan menunggu persetujuan.'))ask(false)}}>Ya, ajukan</button>
        <button className="btn" onClick={()=>ask(false)}>Kembali</button></div></div>}
      <Table rows={enrolled.data??[]} cols={courseCols} action={row=><button className="btn danger" disabled={!editable||w.working}
        onClick={()=>w.save(root+'krs/'+row.id,'DELETE',{},'Kelas dikeluarkan.')}>Batalkan</button>}/>
    </Panel>
    <Panel title="Mata kuliah tersedia"><Table rows={courses.data??[]} cols={[...courseCols,['kuota','Kuota',r=>r.peserta+'/'+r.kuota]]}
      action={row=>row.terdaftar?<span className="badge">Di KRS</span>:<button className="btn primary" disabled={!editable||w.working||row.peserta>=row.kuota}
        onClick={()=>w.save(root+'krs','POST',{kelas_id:row.id},'Kelas ditambahkan.')}>Ambil kelas</button>}/></Panel></>
}
export function Approval({semesterId}) {
  const [selected,choose]=useState(''),w=useWrite()
  const list=useData(path('krs/persetujuan',semesterId),w.rev)
  const chosen=useData(selected?root+'krs/persetujuan/'+selected:null,w.rev)
  async function decide(e) {
    e.preventDefault()
    const form=new FormData(e.currentTarget,e.nativeEvent.submitter)
    await w.save(root+'krs/persetujuan/'+selected,'POST',Object.fromEntries(form),'Keputusan KRS disimpan.')
  }
  const detail=chosen.data
  return <><Title title="Persetujuan KRS" detail="Tinjau pilihan kelas mahasiswa bimbingan."/>
    <Notice message={selected ? undefined : w.notice.message} error={list.error} loading={list.loading}/>
    <Panel title="Mahasiswa bimbingan"><Table rows={list.data??[]} cols={[...people,['sks','SKS'],['status','Status',r=><Badge status={r.status}/>]]}
      action={row=><button className="btn" onClick={()=>choose(row.id)}>Lihat KRS</button>}/></Panel>
    {selected&&<Modal title={detail?'KRS '+detail.nama:'Detail KRS'} onClose={()=>choose('')} busy={w.working}>
      <Notice {...w.notice} error={w.notice.error||chosen.error} loading={chosen.loading}/>
      {detail&&<><Badge status={detail.status}/>
      <Table rows={detail.kelas} cols={courseCols}/>
      {detail.catatan&&<Notice message={detail.catatan}/>}
      {detail.status==='diajukan'&&<form className="sheet" onSubmit={decide}>
        <label className="field">Catatan<textarea name="catatan" maxLength={500} placeholder="Wajib diisi jika ditolak" /></label>
        <div className="actions" style={{marginTop:8}}><button className="btn primary" name="status" value="disetujui" disabled={w.working}>Setujui</button>
          <button className="btn danger" name="status" value="ditolak" disabled={w.working}>Tolak untuk revisi</button></div></form>}</>}
    </Modal>}</>
}
export function StudentRead({type,semesterId}) {
  const result=useData(path(type,semesterId))
  const title={khs:'Kartu Hasil Studi',presensi:'Riwayat Presensi',laporan:'Laporan Aktivitas'}[type]
  const data=result.data
  const cols=type==='khs'?[['kode','Kode'],['mata_kuliah','Mata kuliah'],['sks','SKS'],['akhir','Nilai akhir',row=>Number(row.akhir).toFixed(2)],['huruf','Huruf']]
    :type==='presensi'?[['mata_kuliah','Mata kuliah'],['nomor','Pertemuan'],['tanggal','Tanggal'],['status','Kehadiran']]
      :[['mata_kuliah','Mata kuliah'],['sks','SKS'],['hadir','Hadir'],['tercatat','Presensi tercatat']]
  return <><Title title={title}/><Notice {...result}/>
    {type==='khs'&&<div className="stats">{[['IPS',data?.ips],['IPK',data?.ipk]].map(([label,value])=><div key={label} className="stat"><strong>{value??'—'}</strong><span>{label}</span></div>)}</div>}
    <Panel title={title}><Table rows={(type==='khs'?data?.nilai:data)??[]} cols={cols}/></Panel></>
}
function GradeForm({row,grade,working,save}) {
  return <form className="inline-form" onSubmit={e=>{e.preventDefault(); const f=new FormData(e.currentTarget); save(Object.fromEntries(['tugas','uts','uas'].map(name=>[name,Number(f.get(name))])))}}>
    {['tugas','uts','uas'].map(name=><label className="field" key={name}>{name.toUpperCase()}<input
      aria-label={name.toUpperCase()+' '+row.nama} name={name} type="number" min="0" max="100" step=".01" required disabled={grade?.terbit}
      defaultValue={grade?.[name]??''}/></label>)}<button className="btn" disabled={working||grade?.terbit}>Simpan nilai</button>
  </form>
}
export function LecturerClass({type,semesterId}) {
  const w=useWrite()
  const [selected,setSelected]=useState(''),[session,setSession]=useState(''),[confirm,ask]=useState(false)
  const classes=useData(path('kelas',semesterId))
  const options=(classes.data??[]).map(row=>[row.id,row.kode+' · '+row.mata_kuliah+' · '+row.kelas])
  const classId=options.some(([key])=>String(key)===selected)?selected:options[0]?.[0]
  const students=useData(classId?root+'kelas/'+classId+'/peserta':null)
  const matches=type==='presensi'&&classId
  const meetings=useData(matches?withQuery(root+'pertemuan','kelas_id',classId):null,w.rev)
  const meetingId=(meetings.data??[]).some(row=>String(row.id)===session)?session:meetings.data?.at(-1)?.id
  const attendance=useData(meetingId?withQuery(root+'presensi','pertemuan_id',meetingId):null,w.rev)
  const grades=useData(type==='nilai'&&classId?withQuery(root+'nilai','kelas_id',classId):null,w.rev)
  const title={kelas:'Kelas Saya',presensi:'Presensi Kelas',nilai:'Nilai Kelas'}[type]
  const dataError=[classes,students,meetings,attendance,grades].find(row=>row.error)?.error
  return <><Title title={title}/><Notice {...w.notice} error={w.notice.error||dataError} loading={[classes,students,meetings,attendance,grades].some(row=>row.loading)}/>
    <Panel title="Kelas yang diampu"><div className="toolbar"><Choice label="Kelas" value={classId} options={options}
      onChange={value=>{setSelected(value);setSession('');ask(false)}}/></div>
      {type==='kelas'&&<Table rows={classes.data??[]} cols={courseCols}/>}
      {type==='presensi'&&classId&&<form className="toolbar" onSubmit={e=>{
        e.preventDefault();const f=new FormData(e.currentTarget)
        w.save(root+'pertemuan','POST',{kelas_id:Number(classId),nomor:Number(f.get('nomor')),tanggal:f.get('tanggal')},'Pertemuan dibuat.')
      }}><label className="field">Nomor<input name="nomor" type="number" min="1" required/></label>
        <label className="field">Tanggal<input name="tanggal" type="date" required/></label><button className="btn primary" disabled={w.working}>Buat pertemuan</button>
      </form>}
      {type==='presensi'&&<div className="toolbar"><Choice label="Pertemuan" value={meetingId} options={(meetings.data??[]).map(row=>[row.id,row.nomor+' · '+row.tanggal])} onChange={setSession}/></div>}
    </Panel>
    <Panel title="Peserta disetujui" action={type==='nilai'&&<button className="btn primary" disabled={!grades.data?.some(row=>!row.terbit)||w.working} onClick={()=>ask(true)}>Publikasikan nilai</button>}>
      {confirm&&<div className="sheet"><h3>Publikasikan nilai dan kunci perubahannya?</h3><div className="actions"><button className="btn primary" onClick={async()=>{
        if(await w.save(root+'nilai/publikasi','POST',{kelas_id:Number(classId)},'Nilai dipublikasikan.'))ask(false)
      }} disabled={w.working}>Ya, publikasikan</button><button className="btn" onClick={()=>ask(false)}>Batal</button></div></div>}
      {type==='kelas'&&<Table rows={students.data??[]} cols={people}/>}
      {type==='presensi'&&meetingId&&!attendance.loading&&<Table rows={students.data??[]} cols={people}
        action={row=><form key={meetingId+':'+w.rev} className="inline-form" onSubmit={e=>{
          e.preventDefault()
          w.save(root+'presensi','POST',{pertemuan_id:Number(meetingId),item_id:row.id,status:new FormData(e.currentTarget).get('status')},'Presensi disimpan.')
        }}><label className="field">Kehadiran<select aria-label={'Presensi '+row.nama} name="status" defaultValue={attendance.data?.find(x=>x.item_id===row.id)?.status??'hadir'}>
          {['hadir','izin','sakit','alpa'].map(option=><option key={option}>{option}</option>)}</select></label><button className="btn" disabled={w.working}>Simpan</button></form>}/>}
      {type==='nilai'&&!grades.loading&&<Table rows={students.data??[]} cols={[...people,['akhir','Nilai',row=>{
        const grade=grades.data?.find(r=>r.item_id===row.id)
        return grade?Number(grade.akhir).toFixed(2)+' · '+grade.huruf+(grade.terbit?' (Terbit)':' (Draf)'):'—'
      }]]} action={row=><GradeForm key={classId+':'+w.rev} row={row} grade={grades.data?.find(r=>r.item_id===row.id)}
        working={w.working} save={input=>w.save(root+'nilai','POST',{...input,item_id:row.id},'Nilai disimpan.')}/>}/>}
    </Panel></>
}
export function LecturerReport({semesterId}) {
  const result=useData(path('laporan',semesterId))
  return <><Title title="Laporan Aktivitas"/><Notice {...result}/><Panel title="Aktivitas kelas"><Table rows={result.data??[]}
    cols={[['mata_kuliah','Mata kuliah'],['kelas','Kelas'],['peserta','Peserta'],['pertemuan','Pertemuan'],['nilai_terbit','Nilai terbit']]}/></Panel></>
}
export function Schedule({data}) {
  return <><Title title="Jadwal Perkuliahan" detail="Waktu ditampilkan dalam WITA."/><Panel title="Jadwal semester"><Table rows={data??[]} cols={scheduleCols}/></Panel></>
}
