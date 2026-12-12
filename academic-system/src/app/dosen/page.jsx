import {pageUser} from '@/lib/auth'
import Portal from '@/components/portal'
export default async function Page() {
  const user=await pageUser('dosen')
  return <Portal role="dosen" user={{nama:user.nama}} />
}
