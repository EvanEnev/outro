import tmdb from '@renderer/api/tmdb'
import { movieCard, tvCard } from '@renderer/api/cards'
import { imageUrl } from '@renderer/api/images'
import { CardItem } from '@renderer/components/home/Top'
import { hasRole, isForeign, personRoles, type Role } from '@renderer/lib/crew'

export interface Person {
  name: string
  photo: string | null
  biography: string
  birthday: string | null
  deathday: string | null
  birthplace: string | null
  works: { role: Role; movies: CardItem[]; shows: CardItem[] }[]
}

const NOT_ROLES = [10767, 10763]

interface Credit {
  id: number
  character?: string
  release_date?: string
  first_air_date?: string
}
const released = (role: Credit): string => role.release_date || role.first_air_date || ''

function toCards<T extends Credit>(roles: T[], toCard: (role: T) => CardItem): CardItem[] {
  const sorted = roles.toSorted((a, b) => released(b).localeCompare(released(a)))
  const unique = new Map(sorted.map((role) => [role.id, role]))
  return [...unique.values()].map((role) => {
    const card = toCard(role)
    return { ...card, subtitle: [card.subtitle, role.character].filter(Boolean).join(', ') }
  })
}

export async function getPerson(id: number, contentLanguage: string): Promise<Person> {
  const res = await tmdb.people.details(id, ['movie_credits', 'tv_credits'], contentLanguage)
  const english = !res.biography || isForeign(res.name) ? await tmdb.people.details(id) : res

  const movies = res.movie_credits
  const shows = res.tv_credits
  const roles = shows.cast.filter((c) => !c.genre_ids.some((g) => NOT_ROLES.includes(g)))

  return {
    name: isForeign(res.name) ? english.name : res.name,
    photo: imageUrl(res.profile_path, 'h632'),
    biography: res.biography || english.biography,
    birthday: res.birthday,
    deathday: res.deathday,
    birthplace: res.place_of_birth,
    works: personRoles(
      [...movies.crew, ...shows.crew].map((c) => c.job),
      movies.cast.length + roles.length > 0,
      res.known_for_department
    ).map((role) =>
      role === 'actor'
        ? { role, movies: toCards(movies.cast, movieCard), shows: toCards(roles, tvCard) }
        : {
            role,
            movies: toCards(
              movies.crew.filter((c) => hasRole(role, c.job)),
              movieCard
            ),
            shows: toCards(
              shows.crew.filter((c) => hasRole(role, c.job)),
              tvCard
            )
          }
    )
  }
}
