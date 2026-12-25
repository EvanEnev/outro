const JOBS = {
  creator: ['Creator'],
  director: ['Series Director', 'Director'],
  writer: ['Series Composition', 'Screenplay', 'Writer'],
  story: ['Comic Book', 'Novel', 'Book', 'Original Story', 'Original Series Creator', 'Story'],
  composer: ['Original Music Composer', 'Music'],
  camera: ['Director of Photography'],
  design: ['Character Designer']
}

type CrewRole = keyof typeof JOBS
export type Role = CrewRole | 'actor'

export interface CrewGroup {
  role: CrewRole
  people: { id: number; name: string }[]
}

const ROLES = Object.keys(JOBS) as CrewRole[]
const MAX_PEOPLE = 4

export function pickCrew(
  credits: { id: number; name: string; job: string; episodes?: number }[]
): CrewGroup[] {
  return ROLES.flatMap((role) => {
    const job = JOBS[role].find((j) => credits.some((c) => c.job === j))
    const people = credits
      .filter((c) => c.job === job)
      .sort((a, b) => (b.episodes ?? 0) - (a.episodes ?? 0))
      .map(({ id, name }) => [id, { id, name }] as const)
    return people.length
      ? [{ role, people: [...new Map(people).values()].slice(0, MAX_PEOPLE) }]
      : []
  })
}

const DEPARTMENTS: Record<string, Role> = {
  Acting: 'actor',
  Directing: 'director',
  Writing: 'writer',
  Sound: 'composer',
  Camera: 'camera'
}

export function personRoles(jobs: string[], acts: boolean, department: string): Role[] {
  const roles: Role[] = ROLES.filter((role) => JOBS[role].some((j) => jobs.includes(j)))
  if (acts) roles.push('actor')
  const main = DEPARTMENTS[department]
  return roles.sort((a, b) => Number(b === main) - Number(a === main))
}

export const hasRole = (role: Role, job: string): boolean =>
  role !== 'actor' && JOBS[role].includes(job)

export const isForeign = (text: string): boolean =>
  /[^\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]/u.test(text)

export function readableNames<T extends { id: number; name: string }>(
  people: T[],
  english: { id: number; name: string }[]
): T[] {
  const names = new Map(english.map((p) => [p.id, p.name]))
  return people.map((p) => (isForeign(p.name) ? { ...p, name: names.get(p.id) ?? p.name } : p))
}
