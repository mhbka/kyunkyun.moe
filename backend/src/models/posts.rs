use std::collections::HashMap;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use super::media::PostMedia;

/// Status of a post.
///
/// Put very simply, draft = not displayed publicly, published = displayed publicly.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "post_status", rename_all = "lowercase")]
pub enum PostStatus {
    Draft,
    Published,
}

/// Defines a blog post.
#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Post {
    pub id: Uuid,
    pub author_id: Uuid,
    pub title: String,
    pub slug: String,
    pub content_md: String,
    pub char_count: i32,
    pub status: PostStatus,
    pub published_at: Option<DateTime<Utc>>,
    pub thumbnail_url: Option<String>,
    pub tags: Vec<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    #[sqlx(skip)]
    pub media: HashMap<Uuid, PostMedia>,
}

/// Summary of a post (mainly for listing posts).
#[derive(Clone, Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct PostSummary {
    pub id: Uuid,
    pub title: String,
    pub slug: String,
    pub thumbnail_url: Option<String>,
    pub tags: Vec<String>,
    pub published_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub char_count: i32,
    pub image_count: i64,
    pub video_count: i64,
}

/// Expands to the `PostSummary` select list for a query over `posts p`.
///
/// Media counts include only media saved with the post and exclude each video's
/// generated poster image. A macro keeps the SQL a compile-time literal.
macro_rules! post_summary_columns {
    () => {
        "p.id, p.title, p.slug, p.thumbnail_url, p.tags, p.published_at, p.updated_at,
         p.char_count,
         (select count(*) from post_media_references r
            join post_media m on m.id = r.media_id
           where r.post_id = p.id and m.media_kind = 'image'
             and not exists (select 1 from post_media v where v.video_poster_id = m.id)
         ) as image_count,
         (select count(*) from post_media_references r
            join post_media m on m.id = r.media_id
           where r.post_id = p.id and m.media_kind = 'video'
         ) as video_count"
    };
}
pub(crate) use post_summary_columns;

/// A published-post page with availability of the next page.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PostPage {
    pub posts: Vec<PostSummary>,
    pub has_more: bool,
}

impl PostPage {
    /// Removes the lookahead row while retaining whether another page exists.
    pub fn from_posts(mut posts: Vec<PostSummary>, size: usize) -> Self {
        let has_more = posts.len() > size;
        posts.truncate(size);
        Self { posts, has_more }
    }
}

/// Summary of a draft post for an author's private drafts listing.
#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct DraftPostSummary {
    pub id: Uuid,
    pub title: String,
    pub slug: String,
    pub thumbnail_url: Option<String>,
    pub tags: Vec<String>,
    pub updated_at: DateTime<Utc>,
}

/// Accepts the fields required to create a draft post.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatePostRequest {
    pub title: String,
    pub content_md: String,
    pub slug: Option<String>,
    pub tags: Option<Vec<String>>,
    #[serde(default)]
    pub media_ids: Vec<Uuid>,
}

/// Accepts optional fields to update an existing post.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdatePostRequest {
    pub title: Option<String>,
    pub content_md: Option<String>,
    pub thumbnail_url: Option<String>,
    pub slug: Option<String>,
    pub tags: Option<Vec<String>>,
    pub media_ids: Option<Vec<Uuid>>,
}

#[cfg(test)]
#[path = "../../tests/unit/models/posts.rs"]
mod tests;
