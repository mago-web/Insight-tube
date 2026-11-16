import { Clock, FileText, Film, MessageSquare } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { VideoAnalysisResult } from '../types/analysis.ts';
import { formatDerivedIdeasMarkdown } from '../utils/formatters.ts';
import { CopyButton } from './CopyButton.tsx';

interface DerivedContentStudioProps {
  result: VideoAnalysisResult;
  videoTitle?: string;
  onCopied: (label: string) => void;
}

type ChannelFilter = 'all' | 'short_videos' | 'blog_posts' | 'social_media';

export function DerivedContentStudio({
  result,
  videoTitle,
  onCopied,
}: DerivedContentStudioProps) {
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');

  const allIdeasMarkdown = useMemo(
    () => formatDerivedIdeasMarkdown(result, videoTitle),
    [result, videoTitle],
  );

  const { short_videos, blog_posts, social_media_posts } = result.derived_content_ideas;

  const showShorts = channelFilter === 'all' || channelFilter === 'short_videos';
  const showBlogs = channelFilter === 'all' || channelFilter === 'blog_posts';
  const showSocial = channelFilter === 'all' || channelFilter === 'social_media';

  return (
    <div id="ideas-anchor" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Ideias de Conteúdo Derivado
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Sugestões prontas para multiplicar o vídeo em cortes curtos, artigos SEO e redes sociais.
          </p>
        </div>

        <CopyButton
          text={allIdeasMarkdown}
          label="Copiar Todas as Ideias"
          onCopied={onCopied}
        />
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
        {(
          [
            { id: 'all', label: 'Todos os Canais' },
            { id: 'short_videos', label: `Vídeos Curtos (${short_videos.length})` },
            { id: 'blog_posts', label: `Artigos Blog (${blog_posts.length})` },
            { id: 'social_media', label: `Redes Sociais (${social_media_posts.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setChannelFilter(tab.id)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              channelFilter === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-8">
        {showShorts && short_videos.length > 0 && (
          <section aria-labelledby="shorts-heading" className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h4 id="shorts-heading" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Film className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>Vídeos Curtos</span>
              </h4>
              <span className="text-xs text-slate-500">
                YouTube Shorts · Instagram Reels · TikTok
              </span>
            </div>

            <div className="divide-y divide-slate-200/80">
              {short_videos.map((item, idx) => (
                <div key={idx} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 tabular-nums">
                        <Clock className="h-3 w-3 text-blue-600" aria-hidden="true" />
                        <span>Corte sugerido: {item.suggested_timestamp_range}</span>
                      </span>
                      <h5 className="text-sm font-semibold text-slate-900">{item.title_hook}</h5>
                    </div>
                    <CopyButton
                      variant="subtle"
                      label="Copiar roteiro"
                      text={`Gancho: ${item.title_hook}\nCorte: ${item.suggested_timestamp_range}\nRoteiro: ${item.concept}`}
                      onCopied={onCopied}
                    />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.concept}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {showBlogs && blog_posts.length > 0 && (
          <section aria-labelledby="blog-heading" className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h4 id="blog-heading" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileText className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>Artigos de Blog (SEO)</span>
              </h4>
              <span className="text-xs text-slate-500">
                Blog · Medium · LinkedIn Articles
              </span>
            </div>

            <div className="divide-y divide-slate-200/80">
              {blog_posts.map((post, idx) => (
                <div key={idx} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <h5 className="text-sm font-semibold text-slate-900">{post.seo_title}</h5>
                    <CopyButton
                      variant="subtle"
                      label="Copiar pauta"
                      text={`# ${post.seo_title}\n\n${post.outline.map((h) => `## ${h}`).join('\n')}`}
                      onCopied={onCopied}
                    />
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600">
                    {post.outline.map((heading, hIdx) => (
                      <li key={hIdx} className="flex items-baseline gap-2.5">
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          H{hIdx === 0 ? '2' : '3'}
                        </span>
                        <span>{heading}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {showSocial && social_media_posts.length > 0 && (
          <section aria-labelledby="social-heading" className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h4 id="social-heading" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MessageSquare className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>Posts para Redes Sociais</span>
              </h4>
              <span className="text-xs text-slate-500">
                Instagram Carrossel · X/Twitter Thread · LinkedIn
              </span>
            </div>

            <div className="divide-y divide-slate-200/80">
              {social_media_posts.map((post, idx) => (
                <div key={idx} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-blue-700">{post.format}</div>
                      <h5 className="text-sm font-semibold text-slate-900">{post.headline}</h5>
                    </div>
                    <CopyButton
                      variant="subtle"
                      label="Copiar post"
                      text={`[${post.format}] ${post.headline}\n\n${post.key_message}`}
                      onCopied={onCopied}
                    />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{post.key_message}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
