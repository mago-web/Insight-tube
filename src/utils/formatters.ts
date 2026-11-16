import type { VideoAnalysisResult, VideoClassification } from '../types/analysis.ts';

export function getCategoryLabelPt(category: VideoClassification['content_category']): string {
  switch (category) {
    case 'educational':
      return 'Educacional';
    case 'informational':
      return 'Informativo';
    case 'tutorial':
      return 'Tutorial';
    case 'how-to':
      return 'Guia Prático';
    case 'entertainment':
      return 'Entretenimento';
    case 'vlog':
      return 'Vlog';
    default:
      return 'Geral';
  }
}

export function formatKeyPointsMarkdown(result: VideoAnalysisResult, title?: string): string {
  const header = title ? `# ${title}\n\n` : '';
  const topic = `**Tema detectado:** ${result.video_classification.detected_topic}\n\n`;
  const list = result.summary_10_key_points
    .map((p) => `${String(p.index).padStart(2, '0')}. **[${p.timestamp}] ${p.title}** — ${p.description}`)
    .join('\n');
  return `${header}${topic}## 10 Pontos-Chave\n\n${list}`;
}

export function formatActionPointsMarkdown(result: VideoAnalysisResult, title?: string): string {
  if (!result.action_points.length) return '';
  const header = title ? `# Pontos de Ação — ${title}\n\n` : '## Pontos de Ação Educacionais\n\n';
  const items = result.action_points
    .map(
      (a) =>
        `- [ ] **Passo ${a.step} (${a.related_timestamp}): ${a.action_title}**\n  ${a.action_description}`,
    )
    .join('\n');
  return `${header}${items}`;
}

export function formatDerivedIdeasMarkdown(result: VideoAnalysisResult, title?: string): string {
  const header = title ? `# Ideias de Conteúdo Derivado — ${title}\n\n` : '# Ideias de Conteúdo Derivado\n\n';

  const shorts = result.derived_content_ideas.short_videos
    .map(
      (s, idx) =>
        `${idx + 1}. **[${s.suggested_timestamp_range}] ${s.title_hook}**\n   ${s.concept}`,
    )
    .join('\n');

  const blogs = result.derived_content_ideas.blog_posts
    .map(
      (b, idx) =>
        `${idx + 1}. **${b.seo_title}**\n${b.outline.map((h) => `   - ${h}`).join('\n')}`,
    )
    .join('\n');

  const social = result.derived_content_ideas.social_media_posts
    .map(
      (p, idx) =>
        `${idx + 1}. **(${p.format}) ${p.headline}**\n   ${p.key_message}`,
    )
    .join('\n');

  return `${header}## Vídeos Curtos (Shorts / Reels / TikTok)\n${shorts}\n\n## Artigos de Blog (SEO)\n${blogs}\n\n## Redes Sociais\n${social}`;
}

export function formatFullReportMarkdown(result: VideoAnalysisResult, title?: string): string {
  const sections = [
    formatKeyPointsMarkdown(result, title),
    formatActionPointsMarkdown(result),
    formatDerivedIdeasMarkdown(result),
  ].filter(Boolean);
  return sections.join('\n\n---\n\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
