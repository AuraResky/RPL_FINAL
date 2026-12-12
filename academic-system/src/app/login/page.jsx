'use client'

import { useState, Suspense } from 'react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { api, Notice } from '@/components/ui'

function LoginForm() {
  const params=useSearchParams()
  const [show,setShow]=useState(false)
  const [working,setWorking]=useState(false)
  const [error,setError]=useState('')
  async function enter(e) {
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    setWorking(true)
    setError('')
    try { window.location.replace((await api('/api/auth/login','POST',data)).redirect) }
    catch(e){setError(e.message);setWorking(false)}
  }
  return <>
    {params.get('reauth')==='1'&&<p className="login-helper">Sesi berakhir. Masuk kembali untuk melanjutkan.</p>}
    <form onSubmit={enter}>
      <label className="field">Nama pengguna<input aria-label="Nama pengguna" placeholder="Masukkan nama pengguna" name="username" autoComplete="username" required /></label>
      <label className="field">Kata sandi<span className="password">
        <input aria-label="Kata sandi" placeholder="••••••••" name="password" autoComplete="current-password" type={show?'text':'password'} required />
        <button type="button" aria-label={show?'Sembunyikan kata sandi':'Tampilkan kata sandi'} className="eye" onClick={()=>setShow(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button>
      </span></label>
      <Notice error={error} />
      <button className="btn primary login-submit" disabled={working}>{working?'Memproses…':'Masuk'}</button>
    </form>
  </>
}
export default function Login() {
  return <main className="login-page">
    <div className="login-landscape" aria-hidden="true">
          <svg
            viewBox="0 0 1440 240"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="login-hills"
            preserveAspectRatio="none"
          >
            <path
              d="M0 125C220 78 430 148 670 105C900 66 1140 130 1440 75V240H0V125Z"
              fill="#D6DFC2"
            />
            <g fill="#B7C59E">
              <rect x="118" y="82" width="5" height="28" rx="2.5" />
              <circle cx="120.5" cy="74" r="16" />
              <circle cx="107" cy="82" r="11" />
              <circle cx="134" cy="82" r="11" />

              <rect x="160" y="94" width="4" height="20" rx="2" />
              <circle cx="162" cy="88" r="11" />
            </g>
            <g fill="#B7C59E">
              <rect x="1310" y="66" width="5" height="26" rx="2.5" />
              <circle cx="1312.5" cy="58" r="15" />
              <circle cx="1300" cy="66" r="10" />
              <circle cx="1325" cy="66" r="10" />
            </g>
            <path
              d="M0 152C280 184 520 128 800 156C1080 182 1270 125 1440 150V240H0V152Z"
              fill="#E6ECD8"
            />
          </svg>
      <div className="login-grass"><span>Akasia</span></div>
    </div>
    <section className="login-card">
      <header className="login-brand">
        <div className="login-mascot"><Image src="/brand/ayam-akasia.png" width={76} height={76} alt="Logo ayam Akasia" priority /></div>
        <h1>Akasia</h1>
        <p>Masuk ke Sistem Informasi Akademik</p>
      </header>
      <div className="login-form"><Suspense fallback={null}><LoginForm /></Suspense></div>
    </section>
  </main>
}
