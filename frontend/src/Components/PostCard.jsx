import EditorialImage from "./EditorialImage";
import { Link } from "react-router-dom";

function excerpt(post) {
  const text = post.content?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || "";
  return text.length > 150 ? `${text.slice(0, 147)}...` : text;
}

function readingTime(post) {
  const words = post.content?.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length || 0;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
}

const PostCard = ({ $id, title, featuredImage, category, featured, authorName, $createdAt, content, authorAvatar, imageLayout = "standard" }) => {
  const normalizedCategory = typeof category === "string" ? category : "Story";
  const date = $createdAt ? new Date($createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";

  return (
    <Link to={`/post/${$id}`} aria-label={`Read ${title}`} className="group block">
      <article className="overflow-hidden border-b border-[var(--border)] pb-6 transition-colors duration-300">
        <div className="relative">
          <EditorialImage
            fileId={featuredImage}
            className={imageLayout === "landscape" ? "aspect-[16/9]" : "aspect-[4/3]"}
            imageClassName="transition-transform duration-700 group-hover:scale-[1.03]"
          />
          {featured && (
            <span className="absolute left-4 top-4 bg-[var(--surface)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--burgundy)]">
              Editor&apos;s Pick
            </span>
          )}
        </div>
        <div className="pt-5">
          {normalizedCategory && (
            <p className="text-[11px] font-bold uppercase tracking-[0.19em] text-[var(--burgundy)]">
              {normalizedCategory}
            </p>
          )}
          <h2 className="editorial-title mt-2 text-[30px] font-semibold leading-[0.98] text-[var(--ink)] transition-colors group-hover:text-[var(--burgundy)]">
            {title}
          </h2>
          <p className="mt-3 line-clamp-2 text-sm leading-6 text-[var(--ink-muted)]">
            {excerpt({ content })}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
            {authorAvatar && <EditorialImage fileId={authorAvatar} className="h-6 w-6 rounded-full" />}
            <span className="font-semibold text-[var(--ink)]">{authorName || "Scriptora writer"}</span>
            {date && <><span aria-hidden="true">·</span><time dateTime={$createdAt}>{date}</time></>}
            <span aria-hidden="true">·</span>
            <span>{readingTime({ content })}</span>
          </div>
        </div>
      </article>
    </Link>
  );
};

export default PostCard;
