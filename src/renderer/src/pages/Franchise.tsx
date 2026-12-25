import { useParams } from 'react-router-dom'
import Top from '@renderer/components/home/Top'
import { useFranchise } from '@renderer/hooks/useFranchises'

export default function Franchise(): React.JSX.Element {
  const { id } = useParams()
  const { data, isLoadingError, refetch } = useFranchise(Number(id))

  return <Top grid title={data?.title} query={{ data: data?.movies, isLoadingError, refetch }} />
}
