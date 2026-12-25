import { IconUser } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import FadeImage from '@renderer/components/global/FadeImage'

export interface PersonCard {
  key: string
  to: string
  name: string
  note: string
  photo: string | null
}

export default function People({
  title,
  people
}: {
  title: string
  people: PersonCard[]
}): React.JSX.Element {
  return (
    <section className="flex flex-col gap-4 px-12">
      <h2 className="section-title">{title}</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(--spacing(28),1fr))] gap-x-5 gap-y-6 text-sm">
        {people.map(({ key, to, name, note, photo }) => (
          <li key={key}>
            <Link to={to} className="group/card flex flex-col gap-0.5 outline-none">
              <span className="group-hover/card:ring-foreground group-focus-visible/card:ring-foreground bg-muted relative mb-2 block aspect-square overflow-hidden rounded-full ring-2 ring-transparent transition-shadow">
                {photo ? (
                  <FadeImage src={photo} className="size-full object-cover" />
                ) : (
                  <IconUser className="text-muted-foreground absolute inset-0 m-auto size-8" />
                )}
              </span>
              <span className="text-center font-medium">{name}</span>
              <span className="text-foreground/70 text-center">{note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
