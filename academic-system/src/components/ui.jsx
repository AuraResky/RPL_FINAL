'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Image from 'next/image'
import { X } from 'lucide-react'

export const roleName={admin:'Administrator',dosen:'Dosen',mahasiswa:'Mahasiswa'}
export const days=['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu']
export const statusName={draf:'Draf',diajukan:'Menunggu persetujuan',ditolak:'Perlu revisi',disetujui:'Disetujui'}
export const withQuery=(path,field,value)=>value?path+'?'+new URLSearchParams({[field]:value}):null

export async function api(path,method='GET',body,signal) {
  const response=await fetch(path,{method,signal,cache:'no-store',
    headers:body===undefined?undefined:{'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body)})
  if (response.status===401 && !path.startsWith('/api/auth/')) window.location.replace('/login?reauth=1')
  const data=await response.json()
  if (!response.ok||!data.success) throw new Error(data.error?.message??'Permintaan gagal.')
  return data.data
}

export function useData(path,rev=0) {
  const [result,set]=useState({})
  useEffect(()=>{
    if(!path)return
    const c=new AbortController()
    api(path,'GET',undefined,c.signal).then(data=>{if(!c.signal.aborted)set({path,rev,data})})
      .catch(error=>{if(!c.signal.aborted)set({path,rev,error:error.message})})
    return ()=>c.abort()
  },[path,rev])
  const valid=result.path===path&&result.rev===rev
  return valid?result:{loading:Boolean(path)}
}

export function useWrite() {
  const [rev,setRev]=useState(0)
  const [working,setWorking]=useState(false)
  const [notice,setNotice]=useState({})
  async function save(path,method,body,message) {
    setWorking(true)
    setNotice({})
    try {
      await api(path,method,body)
      setRev(n=>n+1)
      setNotice({message})
      return true
    } catch(e) {
      setNotice({error:e.message})
      return false
    } finally { setWorking(false) }
  }
  return {rev,working,notice,save}
}

export function Brand() {
  return <div className="brand"><Image className="brand-icon" src="/brand/ayam-akasia.png" width={43} height={43} alt="" /><span>Akasia<small>PORTAL AKADEMIK</small></span></div>
}
export function Notice({error,message,loading}) {
  if(error)return <p className="notice error" role="alert">{error}</p>
  if(message)return <p className="notice" role="status">{message}</p>
  if(loading)return <p className="notice" role="status">Memuat data…</p>
  return null
}
export function Title({title,detail,action}) {
  return <header className="section-title"><div><h1>{title}</h1>{detail&&<p>{detail}</p>}</div>{action}</header>
}
export function Panel({title,action,children}) {
  return <section className="panel"><div className="panel-title"><h2>{title}</h2>{action}</div>{children}</section>
}
export function Badge({status}) {
  return <span className={'badge '+(status==='disetujui'?'approved':status==='ditolak'?'rejected':'')}>{statusName[status]??status}</span>
}
export function Table({rows=[],cols,action,empty='Belum ada data.'}) {
  if(!rows.length)return <p className="empty">{empty}</p>
  return <div className="table-wrap"><table><thead><tr>{cols.map(([key,label])=><th key={key} scope="col">{label}</th>)}{action&&<th scope="col">Aksi</th>}</tr></thead>
  <tbody>{rows.map((row,i)=><tr key={row.id??row.kode??i}>{cols.map(([key,,fn])=><td key={key}>{fn?fn(row):row[key]??'—'}</td>)}{action&&<td>{action(row)}</td>}</tr>)}</tbody></table></div>
}
export function Choice({label,value,options,onChange,placeholder='Pilih'}) {
  return <label className="field">{label}<select aria-label={label} value={value??''} onChange={e=>onChange(e.target.value)}>
    <option value="">{placeholder}</option>{options.map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label>
}
export const scheduleCols=[['hari','Hari',r=>days[r.hari-1]],['mata_kuliah','Mata kuliah'],['kelas','Kelas'],
  ['mulai','Waktu (WITA)',r=>r.mulai+'–'+r.selesai],['ruang','Ruangan'],['dosen','Dosen']]
export const courseCols=[['kode','Kode'],['mata_kuliah','Mata kuliah'],['kelas','Kelas'],['sks','SKS']]

export function Modal({title, onClose, busy = false, children}) {
  const ref = useRef(null)
  const labelId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="modal" aria-labelledby={labelId} onCancel={event => {
    event.preventDefault()
    if (!busy) onClose()
  }}>
    <div className="modal-body">
      <div className="modal-header">
        <h2 id={labelId}>{title}</h2>
        <button type="button" className="btn" aria-label="Tutup dialog" disabled={busy} onClick={onClose}><X size={19}/></button>
      </div>
      {children}
    </div>
  </dialog>
}
