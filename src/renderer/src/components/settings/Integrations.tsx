import BrandIcon from '@renderer/components/settings/BrandIcon'
import Kinopoisk from '@renderer/components/settings/Kinopoisk'
import Letterboxd from '@renderer/components/settings/Letterboxd'
import MyShows from '@renderer/components/settings/MyShows'
import Shikimori from '@renderer/components/settings/Shikimori'
import { FieldGroup } from '@renderer/components/ui/field'

const services = [
  { id: 'shikimori', name: 'Shikimori', Service: Shikimori },
  { id: 'myshows', name: 'MyShows', Service: MyShows },
  { id: 'kinopoisk', name: 'Кинопоиск', Service: Kinopoisk },
  { id: 'letterboxd', name: 'Letterboxd', Service: Letterboxd }
] as const

export default function Integrations(): React.JSX.Element {
  return (
    <div className="@container">
      <div className="grid gap-5 @3xl:grid-cols-2">
        {services.map(({ id, name, Service }) => (
          <section
            key={id}
            aria-label={name}
            className="bg-card flex min-w-0 flex-col gap-6 rounded-xl p-6"
          >
            <h2 className="section-title flex items-center gap-2.5">
              <BrandIcon name={id} />
              {name}
            </h2>
            <FieldGroup className="gap-8">
              <Service />
            </FieldGroup>
          </section>
        ))}
      </div>
    </div>
  )
}
