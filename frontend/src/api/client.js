const API_URL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'

export async function apiGet(path) {
  const response = await fetch(`${API_URL}${path}`)
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`)
  }
  return response.json()
}