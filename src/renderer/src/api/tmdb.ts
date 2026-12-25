import { TMDB } from 'tmdb-ts'

window.fetch = window.fetch.bind(window)

export default new TMDB(import.meta.env.VITE_TMDB_TOKEN)
