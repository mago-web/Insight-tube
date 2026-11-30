export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
}

export interface AuthSessionPayload {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
}

export interface VideoClassification {
  is_educational_or_informational: boolean;
  content_category: 'educational' | 'informational' | 'tutorial' | 'how-to' | 'entertainment' | 'vlog' | 'other';
  detected_topic: string;
}

export interface KeyPointItem {
  index: number;
  timestamp: string;
  title: string;
  description: string;
}

export interface ActionPointItem {
  step: number;
  action_title: string;
  action_description: string;
  related_timestamp: string;
}

export interface ShortVideoIdea {
  title_hook: string;
  concept: string;
  suggested_timestamp_range: string;
}

export interface BlogPostIdea {
  seo_title: string;
  outline: string[];
}

export interface SocialMediaPostIdea {
  format: 'Carrossel' | 'Thread' | 'Post Único' | string;
  headline: string;
  key_message: string;
}

export interface DerivedContentIdeas {
  short_videos: ShortVideoIdea[];
  blog_posts: BlogPostIdea[];
  social_media_posts: SocialMediaPostIdea[];
}

export interface VideoAnalysisResult {
  video_classification: VideoClassification;
  summary_10_key_points: KeyPointItem[];
  action_points: ActionPointItem[];
  derived_content_ideas: DerivedContentIdeas;
}

export interface SavedAnalysisEntry {
  id: string;
  userId?: string;
  createdAt: string;
  videoUrlOrTitle: string;
  transcriptExcerpt: string;
  transcriptLength: number;
  result: VideoAnalysisResult;
  completedSteps: number[];
}
