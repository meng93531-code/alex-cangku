/**
 * 自动生成，请勿手改。
 * 来源：http://127.0.0.1:3001/api/articles
 * 生成时间：2026-12-02T04:46:58.212Z
 */
export type ArticleSnapshotItem = {
  id: string
  type: 'news' | 'case'
  title: string
  slug: string
  summary: string
  coverUrl: string | null
  tags: string[]
  publishedAt: string | null
  viewCount: number
  client?: string | null
  industry?: string | null
  metrics?: { value: string; label: string }[] | null
  authorName?: string | null
  contentHtml?: string
}

export const ARTICLES_SNAPSHOT = {
  "news": [],
  "case": [],
  "details": {}
} as {
  news: ArticleSnapshotItem[]
  case: ArticleSnapshotItem[]
  details: Record<string, ArticleSnapshotItem & { contentHtml: string }>
};
