'use client'
import { useState } from 'react'
import { Badge, Choice, days, Modal, Notice, Panel, Table, Title, useData, useWrite, withQuery } from './ui'

const root='/api/admin/'
const profile=[['nama','Nama'],['email','Email','email'],['prodi_id','Program studi','prodi']]
const account=[['username','Nama pengguna','text',true],['password','Kata sandi','password',true]]
const specs={
 mahasiswa:[...profile,['nim','NIM'],['angkatan','Angkatan','number'],['wali_id','Dosen wali','dosen'],...account],
 dosen:[...profile,['nidn','NIDN'],...account],
 'mata-kuliah':[['kode','Kode'],['nama','Nama'],['prodi_id','Program studi','prodi'],['sks','SKS','number']],
 semester:[['nama','Nama semester'],['aktif','Status','bool'],['krs_mulai','KRS mulai','date'],['krs_selesai','KRS selesai','date']],
 kelas:[['nama','Nama kelas'],['matkul_id','Mata kuliah','mata-kuliah'],['dosen_id','Dosen','dosen'],['semester_id','Semester','semester'],['kuota','Kuota','number']],
 jadwal:[['kelas_id','Kelas','kelas'],['hari','Hari','hari'],['mulai','Mulai','time'],['selesai','Selesai','time'],['ruang','Ruang']],
}
export const masterLabels={mahasiswa:'Mahasiswa',dosen:'Dosen','mata-kuliah':'Mata Kuliah',semester:'Semester',kelas:'Kelas',jadwal:'Jadwal'}
function choices(kind,values) {
  if (kind==='hari') return days.map((name,i)=>[i+1,name])
  if (kind==='bool') return [['true','Aktif'],['false','Nonaktif']]
  if (Object.hasOwn(values,kind)) return (values[kind]??[]).map(row=>[row.id,kind==='kelas'?row.nama+' · #'+row.id:row.kode?row.kode+' · '+row.nama:row.nama])
  return null
}
function Form({spec,record,values,submit,close,working}) {
  const fields=spec.filter(([, , ,createOnly])=>!record.id||!createOnly)
  function collect(e) {
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    submit(Object.fromEntries(fields.map(([key,,kind])=>{
      const value=form.get(key)
      return [key,kind==='bool'?value==='true':kind==='number'||choices(kind,values)?Number(value):value]
    })))
  }
  return <form onSubmit={collect} className="sheet"><h3>{record.id?'Ubah data':'Tambah data'}</h3>
    <div className="row-form">{fields.map(([key,label,kind='text'])=>{
      const list=choices(kind,values)
      return <label className="field" key={key}>{label}{list
        ? <select aria-label={label} name={key} defaultValue={record[key]==null?'':String(record[key])} required><option value="">Pilih</option>{list.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>
        : <input aria-label={label} name={key} type={kind} defaultValue={record[key]??''} required minLength={kind==='password'?8:undefined} />}</label>
    })}</div>
    <div className="actions"><button className="btn primary" disabled={working}>Simpan</button><button type="button" className="btn" onClick={close}>Batal</button></div></form>
}
export function Master({type}) {
  const [record,edit]=useState(null),[removed,remove]=useState(null),[query,search]=useState(''),[program,setProgram]=useState('')
  const w=useWrite()
  const spec=specs[type]
  const types=spec.map(([, ,kind])=>kind)
  const uses=(name)=>types.includes(name)
  const main=useData(root+type,w.rev)
  const prodi=useData(uses('prodi')?root+'referensi':null,w.rev)
  const dosen=useData(uses('dosen')?root+'dosen':null,w.rev)
  const matkul=useData(uses('mata-kuliah')?root+'mata-kuliah':null,w.rev)
  const kelas=useData(uses('kelas')?root+'kelas':null,w.rev)
  const semester=useData(uses('semester')?root+'semester':null,w.rev)
  const values={prodi:prodi.data,dosen:dosen.data,'mata-kuliah':matkul.data,kelas:kelas.data,semester:semester.data}
  const cols=spec.filter(([, , ,createOnly])=>!createOnly).map(([key,label,kind])=>[key,label,row=>
    choices(kind,values)?.find(([id])=>String(id)===String(row[key]))?.[1]??row[key]??'—'])
  const list=(main.data??[]).filter(row=>(!program||String(row.prodi_id)===program)&&
    Object.values(row).some(value=>String(value).toLocaleLowerCase().includes(query.toLocaleLowerCase())))
  const refs=[prodi,dosen,matkul,kelas,semester]
  return <><Title title={masterLabels[type]} detail="Kelola data untuk kegiatan akademik." action={<button className="btn primary" onClick={()=>{edit({});remove(null)}} disabled={refs.some(r=>r.loading)}>Tambah {masterLabels[type]}</button>}/>
    <Notice {...w.notice} error={(!record && !removed && w.notice.error)||main.error||refs.find(r=>r.error)?.error} loading={main.loading}/>
    {record&&<Modal title={(record.id?'Ubah ':'Tambah ')+masterLabels[type]} onClose={()=>edit(null)} busy={w.working}>
      <Notice error={w.notice.error}/>
      <Form key={record.id??'new'} spec={spec} record={record} values={values} working={w.working} close={()=>edit(null)}
      submit={async input=>{if(await w.save(root+type+(record.id?'/'+record.id:''),record.id?'PATCH':'POST',input,'Data disimpan.')) edit(null)}}/></Modal>}
    {removed&&<Modal title={'Hapus '+(removed.nama??'jadwal ini')+'?'} onClose={()=>remove(null)} busy={w.working}>
      <Notice error={w.notice.error}/><div className="actions">
      <button className="btn danger" disabled={w.working} onClick={async()=>{if(await w.save(root+type+'/'+removed.id,'DELETE',{},'Data dihapus.'))remove(null)}}>Hapus</button>
      <button className="btn" onClick={()=>remove(null)}>Batal</button></div></Modal>}
    <Panel title={'Daftar '+masterLabels[type]}><div className="toolbar">
      <label className="field">Cari data<input type="search" value={query} onChange={e=>search(e.target.value)} /></label>
      {uses('prodi')&&<Choice label="Program studi" value={program} onChange={setProgram} options={choices('prodi',values)} placeholder="Semua program studi"/>}
    </div><Table cols={cols} rows={list} action={row=><div className="actions">
      <button className="btn" disabled={refs.some(r=>r.loading)} onClick={()=>{edit(row);remove(null)}}>Ubah</button>
      <button className="btn danger" onClick={()=>{remove(row);edit(null)}}>Hapus</button></div>}/></Panel></>
}
export function AdminReport({type}) {
  const semester=useData(root+'semester'),[selected,choose]=useState('')
  const chosen=selected||semester.data?.find(row=>row.aktif)?.id
  const report=useData(withQuery(root+type,'semester_id',chosen))
  const cols=type==='krs'?[['nim','NIM'],['nama','Mahasiswa'],['prodi','Program studi'],['sks','SKS'],['status','Status',row=><Badge status={row.status}/>]]
    :[['kode','Kode'],['mata_kuliah','Mata kuliah'],['kelas','Kelas'],['dosen','Dosen'],['peserta','Peserta'],['pertemuan','Pertemuan'],['nilai_terbit','Nilai terbit']]
  const title=type==='krs'?'Rekap KRS':'Laporan Aktivitas'
  return <><Title title={title}/><Panel title={title}><div className="toolbar">
    <Choice label="Semester" value={chosen} options={(semester.data??[]).map(row=>[row.id,row.nama])} onChange={choose}/>
  </div><Notice error={semester.error||report.error} loading={semester.loading||report.loading}/><Table rows={report.data??[]} cols={cols}/></Panel></>
}
