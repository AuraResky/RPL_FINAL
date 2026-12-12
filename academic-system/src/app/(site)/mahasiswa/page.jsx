import {pageUser} from '@/lib/auth'
import Portal from '@/components/portal'
export default async function Page() {
  const user=await pageUser('mahasiswa')
  return <Portal role="mahasiswa" user={{nama:user.nama}} />
}
