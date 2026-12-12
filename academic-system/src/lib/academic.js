import { pool, write } from './db'
import { ApiError, bad, conflict, id, missing } from './http'

const planned = `SELECT r.id,r.status,r.catatan,m.nama,m.nim,d.nama AS wali,
  (SELECT coalesce(sum(a.sks),0)::int FROM krs_item i JOIN kelas k ON k.id=i.kelas_id
   JOIN matkul a ON a.id=k.matkul_id WHERE i.krs_id=r.id) AS sks
  FROM krs r JOIN mahasiswa m ON m.id=r.mahasiswa_id JOIN dosen d ON d.id=m.wali_id`
const units = `SELECT i.id,k.id AS kelas_id,k.nama AS kelas,m.kode,m.nama AS mata_kuliah,m.sks,d.nama AS dosen
  FROM krs_item i JOIN kelas k ON k.id=i.kelas_id JOIN matkul m ON m.id=k.matkul_id JOIN dosen d ON d.id=k.dosen_id`
const timetable = `SELECT j.id,j.hari,k.nama AS kelas,m.nama AS mata_kuliah,d.nama AS dosen,
  to_char(j.mulai,'HH24:MI') AS mulai,to_char(j.selesai,'HH24:MI') AS selesai,j.ruang
  FROM jadwal j JOIN kelas k ON k.id=j.kelas_id JOIN matkul m ON m.id=k.matkul_id JOIN dosen d ON d.id=k.dosen_id`
const semesterQuery = `SELECT id,nama,aktif, to_char(krs_mulai,'YYYY-MM-DD') AS krs_mulai,
  to_char(krs_selesai,'YYYY-MM-DD') AS krs_selesai,
  (aktif AND (now() AT TIME ZONE 'Asia/Makassar')::date BETWEEN krs_mulai AND krs_selesai) AS buka
  FROM semester`
const rows = async (sql,args,db=pool) => (await db.query(sql,args)).rows
const one = async (sql,args,db) => (await rows(sql,args,db))[0]
function allow(user,role) {
  if (user.role!==role) throw new ApiError(403,'Akses ditolak.')
}
async function ownClass(db,classId,lecturerId) {
  if (!await one('SELECT id FROM kelas WHERE id=$1 AND dosen_id=$2',[classId,lecturerId],db)) throw missing('Kelas tidak ditemukan.')
}
async function ownItem(db,itemId,lecturerId) {
  const item=await one(`SELECT i.kelas_id FROM krs_item i JOIN krs r ON r.id=i.krs_id JOIN kelas k ON k.id=i.kelas_id
    WHERE i.id=$1 AND k.dosen_id=$2 AND r.status='disetujui'`,[itemId,lecturerId],db)
  if (!item) throw missing('Peserta tidak ditemukan.')
  return item
}
async function checkedPlan(db,recordId) {
  const {n,sks,valid}=await one(`SELECT count(*)::int AS n,coalesce(sum(a.sks),0)::int AS sks,
    bool_and(a.prodi_id=m.prodi_id AND k.semester_id=r.semester_id) AS valid FROM krs_item i JOIN krs r ON r.id=i.krs_id
    JOIN mahasiswa m ON m.id=r.mahasiswa_id JOIN kelas k ON k.id=i.kelas_id JOIN matkul a ON a.id=k.matkul_id WHERE r.id=$1`,[recordId],db)
  if (!n) throw conflict('Pilih minimal satu mata kuliah.')
  if (sks>24) throw conflict('Batas KRS adalah 24 SKS.')
  if (!valid) throw conflict('Pilihan kelas tidak sesuai program studi atau semester.')
  if (await one(`SELECT 1 FROM krs_item a JOIN krs_item b ON b.krs_id=a.krs_id AND b.id>a.id
    JOIN jadwal ja ON ja.kelas_id=a.kelas_id JOIN jadwal jb ON jb.kelas_id=b.kelas_id AND ja.hari=jb.hari
    AND ja.mulai<jb.selesai AND jb.mulai<ja.selesai WHERE a.krs_id=$1 LIMIT 1`,[recordId],db)) throw conflict('Ada jadwal yang bentrok di KRS.')
}
async function editEnrollment(user,method,parts,input) {
  const studentId=user.mahasiswa_id
  return write(async(db)=>{
    if (method==='DELETE') {
      const result=await one(`SELECT i.id,r.status,r.semester_id FROM krs_item i JOIN krs r ON r.id=i.krs_id
        WHERE i.id=$1 AND r.mahasiswa_id=$2`,[id(parts[1]),studentId],db)
      if (!result) throw missing()
      if (!['draf','ditolak'].includes(result.status)) throw conflict('KRS sudah terkunci.')
      if (!(await one(semesterQuery+' WHERE id=$1',[result.semester_id],db))?.buka) throw conflict('Periode KRS sedang ditutup.')
      await db.query('DELETE FROM krs_item WHERE id=$1',[result.id])
      return null
    }
    if (parts[1]==='ajukan') {
      const semesterId=id(input.semester_id)
      if (!(await one(semesterQuery+' WHERE id=$1',[semesterId],db))?.buka) throw conflict('Periode KRS sedang ditutup.')
      const record=await one('SELECT id,status FROM krs WHERE mahasiswa_id=$1 AND semester_id=$2',[studentId,semesterId],db)
      if (!record) throw conflict('Pilih minimal satu mata kuliah.')
      if (!['draf','ditolak'].includes(record.status)) throw conflict('KRS sudah terkunci.')
      await checkedPlan(db,record.id)
      return one(`UPDATE krs SET status='diajukan',catatan=NULL,diajukan_at=now(),diputuskan_at=NULL,reviewed_by=NULL
        WHERE id=$1 RETURNING id,status`,[record.id],db)
    }
    const classId=id(input.kelas_id)
    const target=await one(`SELECT k.*,m.prodi_id,m.sks FROM kelas k JOIN matkul m ON m.id=k.matkul_id WHERE k.id=$1`,[classId],db)
    if (!target || target.prodi_id!==user.prodi_id) throw missing('Kelas tidak tersedia untuk program studimu.')
    if (!(await one(semesterQuery+' WHERE id=$1',[target.semester_id],db))?.buka) throw conflict('Periode KRS sedang ditutup.')
    await db.query('INSERT INTO krs(mahasiswa_id,semester_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[studentId,target.semester_id])
    const record=await one('SELECT id,status FROM krs WHERE mahasiswa_id=$1 AND semester_id=$2',[studentId,target.semester_id],db)
    if (!['draf','ditolak'].includes(record.status)) throw conflict('KRS sudah terkunci.')
    const selected=await rows(`SELECT k.matkul_id,m.sks FROM krs_item i JOIN kelas k ON k.id=i.kelas_id
      JOIN matkul m ON m.id=k.matkul_id WHERE i.krs_id=$1`,[record.id],db)
    if (selected.some(k=>k.matkul_id===target.matkul_id)) throw conflict('Mata kuliah sudah ada di KRS.')
    if (selected.reduce((n,k)=>n+k.sks,target.sks)>24) throw conflict('Batas KRS adalah 24 SKS.')
    if ((await one('SELECT count(*)::int AS n FROM krs_item WHERE kelas_id=$1',[classId],db)).n>=target.kuota) throw conflict('Kelas penuh.')
    const item=await one('INSERT INTO krs_item(krs_id,kelas_id) VALUES($1,$2) RETURNING id,kelas_id',[record.id,classId],db)
    await checkedPlan(db,record.id)
    return item
  })
}
async function approval(user,method,parts,input,semesterId) {
  allow(user,'dosen')
  if (parts.length===2 && method==='GET') return rows(planned+` WHERE m.wali_id=$1 AND r.semester_id=$2 AND r.status<>'draf'
    ORDER BY (r.status='diajukan') DESC,m.nama`,[user.dosen_id,semesterId])
  const planId=id(parts[2])
  const query=planned+" WHERE r.id=$1 AND m.wali_id=$2 AND r.status<>'draf'"
  const args=[planId,user.dosen_id]
  if (method==='GET') {
    const record=await one(query,args)
    if (!record) throw missing('Pengajuan tidak ditemukan.')
    return {...record,kelas:await rows(units+` JOIN krs r ON r.id=i.krs_id JOIN mahasiswa s ON s.id=r.mahasiswa_id
      WHERE i.krs_id=$1 AND s.wali_id=$2 AND r.status<>'draf' ORDER BY m.kode`,args)}
  }
  const note=typeof input.catatan==='string' ? input.catatan.trim() : ''
  if (!['disetujui','ditolak'].includes(input.status) || note.length>500 || (input.status==='ditolak'&&!note)) throw bad('Pilih keputusan dan tulis alasan jika ditolak.')
  return write(async(db)=>{
    const record=await one(query,args,db)
    if (!record) throw missing('Pengajuan tidak ditemukan.')
    if (record.status!=='diajukan') throw conflict('Pengajuan sudah diputuskan.')
    if (input.status==='disetujui') await checkedPlan(db,planId)
    return one('UPDATE krs SET status=$2,catatan=$3,diputuskan_at=now(),reviewed_by=$4 WHERE id=$1 RETURNING id,status',
      [planId,input.status,note||null,user.dosen_id],db)
  })
}
const studentGrades=`SELECT m.kode,m.nama AS mata_kuliah,m.sks,r.semester_id,n.akhir,n.huruf,n.bobot
  FROM nilai n JOIN krs_item i ON i.id=n.item_id JOIN krs r ON r.id=i.krs_id JOIN kelas k ON k.id=i.kelas_id
  JOIN matkul m ON m.id=k.matkul_id WHERE r.mahasiswa_id=$1 AND r.status='disetujui' AND n.terbit`
function gpa(list) {
  const credits=list.reduce((n,row)=>n+row.sks,0)
  return credits ? (list.reduce((n,row)=>n+row.sks*row.bobot,0)/credits).toFixed(2) : null
}
export async function academic(user,method,parts,input,q) {
  const [name,sub,tail]=parts
  const student=user.role==='mahasiswa'
  const semesterId=q.get('semester_id') ? id(q.get('semester_id')) : (await one('SELECT id FROM semester WHERE aktif'))?.id ?? null
  const lecturerId=user.dosen_id, studentId=user.mahasiswa_id
  if (name==='krs' && sub==='persetujuan' && ['GET','POST'].includes(method)) return approval(user,method,parts,input,semesterId)
  if (method!=='GET') {
    if (name==='krs') {
      allow(user,'mahasiswa')
      if (method==='DELETE' && sub || method==='POST' && (!sub||sub==='ajukan')) return editEnrollment(user,method,parts,input)
      throw missing()
    }
    allow(user,'dosen')
    if (method!=='POST') throw missing()
    return write(async(db)=>{
      if (name==='pertemuan') {
        const classId=id(input.kelas_id)
        await ownClass(db,classId,lecturerId)
        if (typeof input.tanggal!=='string' || !/^\d{4}-\d\d-\d\d$/.test(input.tanggal)) throw bad('Isi tanggal yang valid.')
        return one('INSERT INTO pertemuan(kelas_id,nomor,tanggal) VALUES($1,$2,$3) RETURNING id',[classId,id(input.nomor),input.tanggal],db)
      }
      if (name==='nilai' && sub==='publikasi') {
        const classId=id(input.kelas_id)
        await ownClass(db,classId,lecturerId)
        return {jumlah:(await db.query(`UPDATE nilai n SET terbit=true FROM krs_item i WHERE n.item_id=i.id AND i.kelas_id=$1 AND NOT n.terbit`,[classId])).rowCount}
      }
      const itemId=id(input.item_id)
      const item=await ownItem(db,itemId,lecturerId)
      if (name==='presensi') {
        const meeting=await one('SELECT kelas_id FROM pertemuan WHERE id=$1',[id(input.pertemuan_id)],db)
        if (meeting?.kelas_id!==item.kelas_id) throw missing('Pertemuan tidak ditemukan.')
        if (!['hadir','izin','sakit','alpa'].includes(input.status)) throw bad('Status presensi tidak valid.')
        return one(`INSERT INTO presensi(pertemuan_id,item_id,status) VALUES($1,$2,$3) ON CONFLICT(pertemuan_id,item_id)
          DO UPDATE SET status=excluded.status RETURNING id`,[id(input.pertemuan_id),itemId,input.status],db)
      }
      if (name==='nilai') {
        const { tugas,uts,uas }=input
        if (![tugas,uts,uas].every(n=>typeof n==='number'&&n>=0&&n<=100&&Number(n.toFixed(2))===n)) throw bad('Nilai harus antara 0–100, maksimal dua desimal.')
        const akhir=(Math.round(tugas*100)*30+Math.round(uts*100)*30+Math.round(uas*100)*40)/10000
        const bobot=akhir>=85?4:akhir>=70?3:akhir>=55?2:akhir>=40?1:0
        const result=await one(`INSERT INTO nilai(item_id,tugas,uts,uas,akhir,huruf,bobot) VALUES($1,$2,$3,$4,$5,$6,$7)
          ON CONFLICT(item_id) DO UPDATE SET tugas=excluded.tugas,uts=excluded.uts,uas=excluded.uas,
          akhir=excluded.akhir,huruf=excluded.huruf,bobot=excluded.bobot WHERE NOT nilai.terbit RETURNING id`,
          [itemId,tugas,uts,uas,akhir,'EDCBA'[bobot],bobot],db)
        if (!result) throw conflict('Nilai terpublikasi terkunci.')
        return result
      }
      throw missing()
    })
  }
  if (name==='dashboard') return { semester:await rows(semesterQuery+' ORDER BY aktif DESC,id DESC'),
    semester_id:semesterId, jadwal:await academic(user,'GET',['jadwal'],{},q),
    ringkasan:student ? (await academic(user,'GET',['krs','status'],{},q)) : {kelas:(await academic(user,'GET',['kelas'],{},q)).length} }
  if (name==='jadwal') return rows(timetable+` WHERE k.semester_id=$1 AND ($2::int IS NULL OR k.dosen_id=$2)
    AND ($3::int IS NULL OR EXISTS(SELECT 1 FROM krs_item i JOIN krs r ON r.id=i.krs_id
      WHERE i.kelas_id=k.id AND r.mahasiswa_id=$3 AND r.status='disetujui')) ORDER BY j.hari,j.mulai,m.kode`,
    [semesterId,lecturerId,studentId])
  if (name==='kelas' && tail==='peserta') {
    allow(user,'dosen')
    await ownClass(pool,id(sub),lecturerId)
    return rows(`SELECT i.id,m.nama,m.nim FROM krs_item i JOIN krs r ON r.id=i.krs_id JOIN mahasiswa m ON m.id=r.mahasiswa_id
      JOIN kelas k ON k.id=i.kelas_id WHERE i.kelas_id=$1 AND k.dosen_id=$2 AND r.status='disetujui' ORDER BY m.nama`,[id(sub),lecturerId])
  }
  if (name==='kelas') return rows(`SELECT k.id,k.nama AS kelas,k.kuota,m.kode,m.nama AS mata_kuliah,m.sks,d.nama AS dosen,
    (SELECT count(*)::int FROM krs_item i WHERE i.kelas_id=k.id) AS peserta,
    EXISTS(SELECT 1 FROM krs_item i JOIN krs r ON r.id=i.krs_id WHERE i.kelas_id=k.id AND r.mahasiswa_id=$4) AS terdaftar
    FROM kelas k JOIN matkul m ON m.id=k.matkul_id JOIN dosen d ON d.id=k.dosen_id
    WHERE k.semester_id=$1 AND ($2::int IS NULL OR k.dosen_id=$2) AND ($3::int IS NULL OR m.prodi_id=$3)
    ORDER BY m.kode,k.nama`,[semesterId,lecturerId,user.prodi_id??null,studentId])
  if (name==='krs') {
    allow(user,'mahasiswa')
    if (sub==='status') return await one(planned+' WHERE r.mahasiswa_id=$1 AND r.semester_id=$2',[studentId,semesterId]) ?? {status:'draf',sks:0}
    return rows(units+' JOIN krs r ON r.id=i.krs_id WHERE r.mahasiswa_id=$1 AND r.semester_id=$2 ORDER BY m.kode',[studentId,semesterId])
  }
  if (name==='khs') {
    allow(user,'mahasiswa')
    const all=await rows(studentGrades+' ORDER BY m.kode',[studentId])
    const local=all.filter(row=>row.semester_id===semesterId)
    return { ips:gpa(local), ipk:gpa(all), nilai:local }
  }
  if (name==='presensi' && student) return rows(`SELECT p.id,m.nama AS mata_kuliah,t.nomor,to_char(t.tanggal,'YYYY-MM-DD') AS tanggal,p.status
    FROM presensi p JOIN pertemuan t ON t.id=p.pertemuan_id JOIN krs_item i ON i.id=p.item_id JOIN krs r ON r.id=i.krs_id
    JOIN kelas k ON k.id=i.kelas_id JOIN matkul m ON m.id=k.matkul_id
    WHERE r.mahasiswa_id=$1 AND r.semester_id=$2 AND r.status='disetujui' ORDER BY t.tanggal DESC,m.nama`,[studentId,semesterId])
  if (name==='nilai' && student) return rows(studentGrades+' AND r.semester_id=$2 ORDER BY m.kode',[studentId,semesterId])
  if (name==='laporan') {
    if (student) return rows(`SELECT i.id,m.nama AS mata_kuliah,m.sks,(SELECT count(*)::int FROM presensi p WHERE p.item_id=i.id AND p.status='hadir') AS hadir,
      (SELECT count(*)::int FROM presensi p WHERE p.item_id=i.id) AS tercatat
      FROM krs_item i JOIN krs r ON r.id=i.krs_id JOIN kelas k ON k.id=i.kelas_id JOIN matkul m ON m.id=k.matkul_id
      WHERE r.mahasiswa_id=$1 AND r.semester_id=$2 AND r.status='disetujui' ORDER BY m.kode`,[studentId,semesterId])
    return rows(`SELECT k.id,m.nama AS mata_kuliah,k.nama AS kelas,
      (SELECT count(*)::int FROM krs_item i JOIN krs r ON r.id=i.krs_id WHERE i.kelas_id=k.id AND r.status='disetujui') AS peserta,
      (SELECT count(*)::int FROM pertemuan p WHERE p.kelas_id=k.id) AS pertemuan,
      (SELECT count(*)::int FROM nilai n JOIN krs_item i ON i.id=n.item_id WHERE i.kelas_id=k.id AND n.terbit) AS nilai_terbit
      FROM kelas k JOIN matkul m ON m.id=k.matkul_id WHERE k.dosen_id=$1 AND k.semester_id=$2 ORDER BY m.kode`,[lecturerId,semesterId])
  }
  allow(user,'dosen')
  if (name==='presensi') {
    const meetingId=id(q.get('pertemuan_id'))
    const meeting=await one('SELECT kelas_id FROM pertemuan WHERE id=$1',[meetingId])
    if (!meeting) throw missing()
    await ownClass(pool,meeting.kelas_id,lecturerId)
    return rows(`SELECT p.* FROM presensi p JOIN pertemuan t ON t.id=p.pertemuan_id JOIN kelas k ON k.id=t.kelas_id
      WHERE p.pertemuan_id=$1 AND k.dosen_id=$2`,[meetingId,lecturerId])
  }
  const classId=id(q.get('kelas_id'))
  await ownClass(pool,classId,lecturerId)
  if (name==='pertemuan') return rows(`SELECT p.id,p.nomor,to_char(p.tanggal,'YYYY-MM-DD') AS tanggal FROM pertemuan p
    JOIN kelas k ON k.id=p.kelas_id WHERE p.kelas_id=$1 AND k.dosen_id=$2 ORDER BY p.nomor`,[classId,lecturerId])
  if (name==='nilai') return rows(`SELECT n.* FROM nilai n JOIN krs_item i ON i.id=n.item_id JOIN kelas k ON k.id=i.kelas_id
    WHERE i.kelas_id=$1 AND k.dosen_id=$2`,[classId,lecturerId])
  throw missing()
}
