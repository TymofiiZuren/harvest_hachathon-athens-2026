// Identifies a plant from a photo via Pl@ntNet, then enriches it with a description
// + photo from Wikipedia.
//
import { PLANTNET_API_KEY } from './config'

const PLANTNET_URL =
  `https://my-api.plantnet.org/v2/identify/k-world-flora?api-key=${PLANTNET_API_KEY}&include-related-images=true`
const IDENTIFY_TIMEOUT_MS = 25000
const WIKI_TIMEOUT_MS = 4000
const WIKI_SUMMARY = 'https://en.wikipedia.org/api/rest_v1/page/summary/'
// Wikipedia's REST API asks clients to identify themselves.
const WIKI_HEADERS = {
  'Api-User-Agent': 'PlantDexClassroom/1.0 (educational hackathon app)',
  Accept: 'application/json',
}

export async function identifyPlant(input) {
  const asset = normalizeImageInput(input)
  if (!asset.uri || !['image/jpeg', 'image/png'].includes(asset.mimeType)) {
    return { status: 'error', code: 'invalidPhoto' }
  }

  const form = new FormData()
  form.append('images', { uri: asset.uri, name: asset.fileName, type: asset.mimeType })
  form.append('organs', 'auto')
  const { ok, status, data, error } = await fetchJson(
    PLANTNET_URL, { method: 'POST', body: form }, IDENTIFY_TIMEOUT_MS
  )

  if (error) return { status: 'error', code: error }
  if (status === 404) return { status: 'noMatch' }
  if (!ok) {
    if ([400, 413, 415].includes(status)) return { status: 'error', code: 'invalidPhoto' }
    if (status === 401 || status === 403) return { status: 'error', code: 'serviceAccess' }
    if (status === 429) return { status: 'error', code: 'quota' }
    return { status: 'error', code: 'unavailable' }
  }

  if (!Array.isArray(data?.results)) return { status: 'error', code: 'unavailable' }
  if (data.results.length === 0) return { status: 'noMatch' }
  const top = data.results[0]
  const species = top?.species
  const scientificName = species?.scientificNameWithoutAuthor
  if (typeof scientificName !== 'string' || !scientificName.trim()) {
    return { status: 'error', code: 'unavailable' }
  }

  const base = {
    scientificName,
    commonName: species.commonNames?.[0] || scientificName,
    family: (species.family && species.family.scientificNameWithoutAuthor) || '',
    confidence: Number.isFinite(top.score) ? Math.round(top.score * 100) : null,
    image: (top.images && top.images[0] && top.images[0].url && top.images[0].url.m) || null,
    source: 'plantnet',
  }

  const enrich = await enrichWiki(base.scientificName, base.commonName)
  // Wikipedia can still come back empty (no article, disambiguation, rate limit).
  // Show a minimal fallback so the card never renders without any description.
  const fallbackDesc = base.family
    ? `${base.commonName} (${base.scientificName}), a species in the ${base.family} family.`
    : `${base.commonName} (${base.scientificName}).`
  return {
    status: 'result',
    plant: {
      ...base,
      description: enrich.description || fallbackDesc,
      image: base.image || enrich.image || null,
      wikiUrl: enrich.wikiUrl || '',
    },
  }
}

function normalizeImageInput(input) {
  if (typeof input === 'string') {
    return { uri: input, fileName: 'plant-photo.jpg', mimeType: 'image/jpeg' }
  }

  const mimeType = input?.mimeType || input?.type || 'image/jpeg'
  const extension = mimeType.includes('png') ? 'png' : 'jpg'
  return {
    uri: input?.uri,
    fileName: input?.fileName || `plant-photo.${extension}`,
    mimeType,
  }
}

async function enrichWiki(scientificName, commonName) {
  for (const title of new Set([scientificName, commonName])) {
    if (!title) continue
    const { data, error } = await fetchJson(
      WIKI_SUMMARY + encodeURIComponent(title.replace(/ /g, '_')),
      { headers: WIKI_HEADERS },
      WIKI_TIMEOUT_MS
    )
    if (error === 'network' || error === 'timeout') break
    if (!data || data.type === 'disambiguation') continue
    const photo = data.originalimage?.source || data.thumbnail?.source || null
    return {
      description: data.extract || '',
      image: photo,
      wikiUrl: data.content_urls?.desktop?.page || '',
    }
  }
  return { description: '', image: null, wikiUrl: '' }
}

async function fetchJson(url, options, timeoutMs) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { ...options, signal: controller.signal })
    if (!response.ok) return { ok: false, status: response.status }
    try {
      return { ok: true, status: response.status, data: await response.json() }
    } catch {
      return { error: controller.signal.aborted ? 'timeout' : 'unavailable' }
    }
  } catch {
    return { error: controller.signal.aborted ? 'timeout' : 'network' }
  } finally {
    clearTimeout(timeout)
  }
}
