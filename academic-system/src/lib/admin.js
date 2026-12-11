import bcrypt from 'bcryptjs'
import { pool, write } from './db'
import { bad, conflict, id, missing } from './http'

const profile = { prodi_id:'id', nama:'text', email:'email' }
const definitions = {
  mahasiswa: { fields:{...profile,wali_id:'id',nim:'text',angkatan:'int'}, account:true },
  dosen: { fields:{...profile,nidn:'text'}, account:true },
  'mata-kuliah': { table:'matkul',fields:{prodi_id:'id',kode:'text',nama:'text',sks:'int'} },
  semester: { fields:{nama:'text',aktif:'bool',krs_mulai:'date',krs_selesai:'date'} },
  kelas: { fields:{matkul_id:'id',dosen_id:'id',semester_id:'id',nama:'text',kuota:'int'} },
  jadwal: { fields:{kelas_id:'id',hari:'int',mulai:'time',selesai:'time',ruang:'text'} },
}
const format = {
  krs_mulai: "to_char(krs_mulai,'YYYY-MM-DD') AS krs_mulai",
  krs_selesai: "to_char(krs_selesai,'YYYY-MM-DD') AS krs_selesai",
  mulai: "to_char(mulai,'HH24:MI') AS mulai", selesai: "to_char(selesai,'HH24:MI') AS selesai",
}
function parsed(type,value,name) {
  if (type==='id' || type==='int') return id(value)
  if (type==='bool' && typeof value==='boolean') return value
  if (typeof value==='string') {
    const clean=value.trim()
    if (type==='text' && clean && clean.length<=120) return clean
    if (type==='email' && clean.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return clean
    if (type==='date' && /^\d{4}-\d\d-\d\d$/.test(clean) && !Number.isNaN(Date.parse(clean)) &&
        new Date(clean).toISOString().slice(0,10)===clean) return clean
    if (type==='time' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(clean)) return clean
  }
  throw bad('Periksa kolom '+name+'.')
}

async function verifyMaster(db,table,row,recordId,current) {
  if (table==='mahasiswa' && !(await db.query('SELECT 1 FROM dosen WHERE id=$1 AND prodi_id=$2',[row.wali_id,row.prodi_id])).rowCount) {
    throw bad('Dosen wali harus berasal dari jurusan mahasiswa.')
  }
  if (current && table==='dosen' && row.prodi_id!==current.prodi_id &&
      (await db.query('SELECT 1 FROM mahasiswa WHERE wali_id=$1 LIMIT 1',[recordId])).rowCount) {
    throw conflict('Alihkan mahasiswa bimbingan sebelum mengganti program studi dosen.')
  }
  if (current && table==='matkul' && (row.sks!==current.sks || row.prodi_id!==current.prodi_id) &&
      (await db.query('SELECT 1 FROM krs_item i JOIN kelas k ON k.id=i.kelas_id WHERE k.matkul_id=$1 LIMIT 1',[recordId])).rowCount) {
    throw conflict('SKS dan program studi terkunci karena mata kuliah sudah tercatat di KRS.')
  }
  if (table==='kelas') {
    const capacity=await db.query('SELECT count(*)::int AS n FROM krs_item WHERE kelas_id=$1',[recordId])
    if (current && capacity.rows[0].n && (row.matkul_id!==current.matkul_id || row.semester_id!==current.semester_id)) {
      throw conflict('Mata kuliah dan semester kelas terkunci karena sudah tercatat di KRS.')
    }
    if (current && (row.dosen_id!==current.dosen_id || row.semester_id!==current.semester_id)) {
      const collision=await db.query(
        `SELECT 1 FROM jadwal a JOIN jadwal b ON a.hari=b.hari AND a.mulai<b.selesai AND b.mulai<a.selesai
          JOIN kelas k ON k.id=b.kelas_id WHERE a.kelas_id=$1 AND b.kelas_id<>$1 AND k.semester_id=$2
          AND (k.dosen_id=$3 OR lower(a.ruang)=lower(b.ruang)) LIMIT 1`,[recordId,row.semester_id,row.dosen_id],
      )
      if (collision.rowCount) throw conflict('Perubahan kelas menyebabkan jadwal bentrok.')
    }
    if (capacity.rows[0].n>row.kuota) throw conflict('Kuota lebih kecil dari jumlah pilihan KRS yang tercatat.')
  }
  if (table==='jadwal') {
    const collision=await db.query(
      `SELECT 1 FROM jadwal j JOIN kelas k ON k.id=j.kelas_id JOIN kelas target ON target.id=$1
      WHERE k.semester_id=target.semester_id AND j.id IS DISTINCT FROM $2 AND j.hari=$3
      AND j.mulai<$5::time AND j.selesai>$4::time
      AND (k.dosen_id=target.dosen_id OR lower(j.ruang)=lower($6)) LIMIT 1`,
      [row.kelas_id,recordId,row.hari,row.mulai,row.selesai,row.ruang],
    )
    if (collision.rowCount) throw conflict('Jadwal bentrok dengan dosen atau ruang.')
  }
}

export async function admin(method,parts,input,query) {
  const [name,rawId] = parts
  if (method==='GET') {
    if (name==='referensi') return (await pool.query('SELECT id,kode,nama FROM prodi ORDER BY nama')).rows
    if (name==='dashboard') return (await pool.query(`SELECT (SELECT count(*)::int FROM mahasiswa) AS mahasiswa,
      (SELECT count(*)::int FROM dosen) AS dosen,(SELECT count(*)::int FROM matkul) AS mata_kuliah,
      (SELECT count(*)::int FROM kelas k JOIN semester s ON s.id=k.semester_id WHERE s.aktif) AS kelas`)).rows[0]
    if (name==='krs') return (await pool.query(`SELECT r.id,m.nim,m.nama,p.nama AS prodi,r.status,
      coalesce(sum(a.sks),0)::int AS sks FROM krs r JOIN mahasiswa m ON m.id=r.mahasiswa_id JOIN prodi p ON p.id=m.prodi_id
      LEFT JOIN krs_item i ON i.krs_id=r.id LEFT JOIN kelas k ON k.id=i.kelas_id LEFT JOIN matkul a ON a.id=k.matkul_id
      JOIN semester s ON s.id=r.semester_id WHERE ($1::int IS NULL AND s.aktif OR s.id=$1)
      GROUP BY r.id,m.id,p.id ORDER BY p.nama,m.nama`,[query.get('semester_id') ? id(query.get('semester_id')) : null])).rows
    if (name==='laporan') return (await pool.query(`SELECT k.id,m.kode,m.nama AS mata_kuliah,k.nama AS kelas,d.nama AS dosen,
      (SELECT count(*)::int FROM krs_item i JOIN krs r ON r.id=i.krs_id WHERE i.kelas_id=k.id AND r.status='disetujui') AS peserta,
      (SELECT count(*)::int FROM pertemuan t WHERE t.kelas_id=k.id) AS pertemuan,
      (SELECT count(*)::int FROM nilai n JOIN krs_item i ON i.id=n.item_id WHERE i.kelas_id=k.id AND n.terbit) AS nilai_terbit
      FROM kelas k JOIN matkul m ON m.id=k.matkul_id JOIN dosen d ON d.id=k.dosen_id JOIN semester s ON s.id=k.semester_id
      WHERE ($1::int IS NULL AND s.aktif OR s.id=$1) ORDER BY m.kode,k.nama`,[query.get('semester_id') ? id(query.get('semester_id')) : null])).rows
  }
  if (!Object.hasOwn(definitions,name)) throw missing()
  const spec=definitions[name]
  const table=spec.table ?? name
  const recordId=rawId ? id(rawId) : null
  const fields=Object.keys(spec.fields)
  const columns=['id',...(spec.account ? ['user_id'] : []),...fields.map(key=>format[key] ?? key)].join(',')
  if (method==='GET') {
    const {rows}=await pool.query(`SELECT ${columns} FROM ${table} ${recordId ? 'WHERE id=$1' : 'ORDER BY id'}`,recordId ? [recordId] : [])
    if (recordId && !rows.length) throw missing()
    return recordId ? rows[0] : rows
  }
  if (method==='POST' && recordId || method!=='POST' && !recordId) throw missing()
  const changes={}
  if (method!=='DELETE') {
    for (const key of fields) {
      if (method==='POST' || Object.hasOwn(input,key)) changes[key]=parsed(spec.fields[key],input[key],key)
    }
    if (!Object.keys(changes).length) throw bad('Isi kolom yang akan disimpan.')
  }
  let hashed
  if (method==='POST' && spec.account) {
    if (typeof input.password!=='string' || input.password.length<8 || Buffer.byteLength(input.password)>72) throw bad('Kata sandi minimal 8 karakter dan maksimal 72 byte.')
    hashed=await bcrypt.hash(input.password,12)
  }
  return write(async (db)=>{
    const current=recordId ? (await db.query(`SELECT ${columns} FROM ${table} WHERE id=$1`,[recordId])).rows[0] : null
    if (recordId && !current) throw missing()
    if (method==='DELETE') {
      if (table === 'dosen') {
        const { rows: [related] } = await db.query(
          `SELECT
             (SELECT count(*)::int FROM kelas WHERE dosen_id = $1) AS kelas,
             (SELECT count(*)::int FROM mahasiswa WHERE wali_id = $1) AS bimbingan,
             (SELECT count(*)::int FROM krs WHERE reviewed_by = $1) AS keputusan`,
          [recordId],
        )
        const reasons = []
        if (related.kelas) reasons.push(`masih mengampu ${related.kelas} kelas`)
        if (related.bimbingan) reasons.push(`masih menjadi dosen wali untuk ${related.bimbingan} mahasiswa`)
        if (related.keputusan) reasons.push(`tercatat sebagai peninjau pada ${related.keputusan} keputusan KRS`)

        if (reasons.length) {
          throw conflict(`Dosen ${current.nama} tidak bisa dihapus karena ${reasons.join(', ')}.`)
        }
      }

      if (table === 'mahasiswa') {
        const { rows: [related] } = await db.query(
          'SELECT count(*)::int AS krs FROM krs WHERE mahasiswa_id = $1',
          [recordId],
        )
        if (related.krs) {
          throw conflict(`Mahasiswa ${current.nama} tidak bisa dihapus karena memiliki ${related.krs} catatan KRS.`)
        }
      }

      await db.query(`DELETE FROM ${table} WHERE id=$1`,[recordId])
      if (spec.account) await db.query('DELETE FROM users WHERE id=$1',[current.user_id])
      return null
    }
    await verifyMaster(db,table,{...current,...changes},recordId,current)
    if (method==='POST') {
      if (spec.account) {
        const {rows:[newUser]}=await db.query('INSERT INTO users(username,password_hash,role) VALUES($1,$2,$3) RETURNING id',
          [parsed('text',input.username,'username'),hashed,name])
        changes.user_id=newUser.id
      }
      const keys=Object.keys(changes)
      return (await db.query(`INSERT INTO ${table}(${keys.join(',')}) VALUES(${keys.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING ${columns}`,Object.values(changes))).rows[0]
    }
    const keys=Object.keys(changes)
    return (await db.query(`UPDATE ${table} SET ${keys.map((key,i)=>key+'=$'+(i+2)).join(',')} WHERE id=$1 RETURNING ${columns}`,
      [recordId,...Object.values(changes)])).rows[0]
  })
}
