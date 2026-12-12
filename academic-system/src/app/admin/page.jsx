import {pageUser} from '@/lib/auth'
import Portal from '@/components/portal'
export default async function Page() {
  const user=await pageUser('admin')
  return <Portal role="admin" user={{nama:user.nama}} />
}
