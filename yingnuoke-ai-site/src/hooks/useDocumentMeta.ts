import { useEffect } from 'react'
import { SITE_CONFIG } from '../data/site'

export function useDocumentMeta(title: string, description: string) {
  useEffect(() => {
    document.title = `${title} | ${SITE_CONFIG.brand}`

    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }
    meta.content = description
  }, [title, description])
}
