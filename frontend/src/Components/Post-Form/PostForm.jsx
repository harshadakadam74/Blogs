import { useCallback, useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button, Input, Select, RTE } from "../index";
import appwriteService from "../../services/api";
import { useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";

const PostForm = ({ post }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setValue,
    control,
    getValues,
    formState: { errors, isSubmitting },
    setError,
    clearErrors,
  } = useForm({
    defaultValues: {
      title: post?.title || location.state?.title || "",
      slug: post?.slug || "",
      content: post?.content || location.state?.content || "",
      status: post?.status || "active",
      category: post?.category || "",
      type: post?.type || "Story",
      featured: post?.featured || false,
      subtitle: post?.subtitle || "",
      tags: post?.tags?.join(", ") || "",
      metaTitle: post?.metaTitle || "",
      metaDescription: post?.metaDescription || "",
    },
  });

  const titleValue = useWatch({ control, name: "title" });
  const contentValue = useWatch({ control, name: "content" });
  const [imagePreview, setImagePreview] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [autosaveMessage, setAutosaveMessage] = useState("");

  const userData = useSelector((state) => state.auth.userData);

  const submit = async (data) => {
    try {
      clearErrors("root");

      if (!userData?.$id) {
        setError("root", { message: "Please sign in again before publishing." });
        return;
      }

      const plainContent = data.content?.replace(/<[^>]+>/g, "").trim();
      if (!plainContent) {
        setError("content", { message: "Content is required." });
        return;
      }

      const selectedImage = data.image?.[0];
      const postData = {
        title: data.title.trim(),
        content: data.content,
        status: data.status,
        category: data.category,
        type: data.type,
        featured: Boolean(data.featured),
          subtitle: data.subtitle?.trim().slice(0, 240) || "",
          tags: typeof data.tags === "string"
            ? data.tags.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 12)
            : [],
          metaTitle: data.metaTitle?.trim().slice(0, 160) || "",
          metaDescription: data.metaDescription?.trim().slice(0, 320) || "",
      };

      if (post) {
        let featuredImage = post.featuredImage;

        if (selectedImage) {
          const file = await appwriteService.uploadFile(selectedImage);
          if (!file) {
            setError("root", { message: "Could not upload the featured image." });
            return;
          }
          featuredImage = file.$id;
        }

        const dbPost = await appwriteService.updatePost(post.$id, {
          ...postData,
          featuredImage,
        });

        if (dbPost) {
          if (selectedImage && post.featuredImage !== featuredImage) {
            await appwriteService.deleteFile(post.featuredImage);
          }
          navigate(`/post/${dbPost.$id}`);
        } else {
          if (selectedImage) {
            await appwriteService.deleteFile(featuredImage);
          }
          setError("root", { message: "Could not update the story. Please try again." });
        }
      } else {
        if (!selectedImage) {
          setError("image", { message: "Featured image is required." });
          return;
        }

        const file = await appwriteService.uploadFile(selectedImage);
        if (!file) {
          setError("root", { message: "Could not upload the featured image." });
          return;
        }

        const dbPost = await appwriteService.createPost({
          ...postData,
          slug: data.slug,
          featuredImage: file.$id,
          userId: userData.$id,
        });

        if (dbPost) {
          navigate(`/post/${dbPost.$id}`);
        } else {
          await appwriteService.deleteFile(file.$id);
          setError("root", { message: "Could not publish the story. Please try again." });
        }
      }
    } catch (error) {
      setError("root", { message: error.message || "Something went wrong. Please try again." });
    }
  };

  const slugTransform = useCallback((value) => {
    if (value && typeof value === "string") {
      return value
        .trim()
        .toLowerCase()
        .replace(/[^\w\s]/gi, "")
        .replace(/\s+/g, "-");
    }

    return "";
  }, []);

  useEffect(() => {
    if (!post && titleValue !== undefined) {
      setValue("slug", slugTransform(titleValue), {
        shouldValidate: true,
      });
    }
  }, [post, titleValue, slugTransform, setValue]);

  useEffect(() => {
    if (post || location.state) return;
    try {
      const saved = JSON.parse(window.localStorage.getItem("scriptora-post-draft") || "null");
      if (!saved) return;
      ["title", "slug", "content", "category", "type", "subtitle", "tags"].forEach((field) => {
        if (saved[field] !== undefined) setValue(field, saved[field], { shouldValidate: false });
      });
    } catch {
      window.localStorage.removeItem("scriptora-post-draft");
    }
  }, [post, location.state, setValue]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  useEffect(() => {
    if (post) return undefined;
    const timer = window.setTimeout(() => {
      const draft = getValues();
      window.localStorage.setItem("scriptora-post-draft", JSON.stringify({
        title: draft.title || "",
        slug: draft.slug || "",
        content: draft.content || "",
        category: draft.category || "",
        type: draft.type || "Story",
        subtitle: draft.subtitle || "",
        tags: draft.tags || "",
      }));
      setAutosaveMessage("Draft saved locally");
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [post, titleValue, contentValue, getValues]);

  return (
    <div className="editorial-page mx-auto w-full max-w-7xl px-3 py-6 sm:px-5 lg:px-8">
      <div className="border border-[var(--border)] bg-[var(--surface)]">
        <form
          onSubmit={handleSubmit(submit)}
          className="flex flex-col gap-5 bg-[var(--surface)] p-4 sm:p-6 lg:flex-row lg:p-8"
        >
        {/* Left Side */}
        <div className="w-full border border-[var(--border)] bg-[var(--paper)] p-5 transition-all duration-300 lg:w-2/3 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">
                {post ? "Edit Story" : "Create New Story"}
              </p>
              <h2 className="mt-2 editorial-title text-3xl font-semibold text-[var(--ink)]">
                {post ? "Update your story" : "Share your next big idea"}
              </h2>
            </div>
            <div className="border border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--burgundy)]">
              {post ? "Draft" : "Fresh"}
            </div>
          </div>

          <div className="space-y-6 ">
            <Input
              label="Title"
              placeholder="Give your story a beautiful title..."
              {...register("title", {
                required: "Title is required.",
                validate: (value) => value.trim().length > 0 || "Title is required.",
              })}
            />
            {errors.title && (
              <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
            )}

            <Input
              label="Subtitle"
              placeholder="A short introduction to your story"
              {...register("subtitle", { maxLength: 240 })}
            />

            <Input
              label="Slug"
              placeholder="story-title"
              readOnly={Boolean(post)}
              {...register("slug", {
                required: "Slug is required.",
                validate: (value) => value.trim().length > 0 || "Slug is required.",
              })}
              onInput={(e) =>
                setValue("slug", slugTransform(e.currentTarget.value), {
                  shouldValidate: true,
                })
              }
            />
            {errors.slug && (
              <p className="mt-1 text-sm text-red-600">{errors.slug.message}</p>
            )}

            <div className="rounded-2xl overflow-hidden border border-gray-200">
              <RTE
                label="Content"
                name="content"
                control={control}
                defaultValue={getValues("content")}
              />
            </div>
            {errors.content && (
              <p className="mt-1 text-sm text-red-600">{errors.content.message}</p>
            )}
          </div>
        </div>

        {/* Right Side */}
        <div className="h-fit w-full border border-[var(--border)] bg-[var(--surface)] p-5 lg:w-1/3">
          <div className="mb-6 border-b border-[var(--border)] pb-4">
            <h2 className="editorial-title text-2xl font-semibold text-[var(--ink)]">
              {post ? "Update Settings" : "Story Settings"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Add details that make your story easier to discover.
            </p>
          </div>

          <Input
            label="Featured Image"
            type="file"
            accept="image/png, image/jpg, image/jpeg, image/webp, image/gif"
            className="mb-6"
            onInput={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file instanceof File) {
                if (imagePreview) URL.revokeObjectURL(imagePreview);
                setImagePreview(URL.createObjectURL(file));
              }
            }}
            {...register("image", {
              required: !post,
              validate: (files) => {
                if (!files?.length) return true;
                if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(files[0].type)) {
                  return "Please choose a PNG, JPG, WebP, or GIF image.";
                }
                return files[0].size <= 5 * 1024 * 1024 || "Image must be 5 MB or smaller.";
              },
            })}
          />
          {errors.image && (
            <p className="-mt-4 mb-6 text-sm text-red-600">{errors.image.message}</p>
          )}

          {(imagePreview || post) && (
            <div className="mb-6">
              <img
                src={imagePreview || appwriteService.getFilePreview(post.featuredImage)}
                alt={post?.title || "Selected featured image"}
                className="aspect-[4/3] w-full border border-[var(--border)] object-cover transition-transform duration-300 hover:scale-[1.02]"
              />
            </div>
          )}

          <Select
            options={[
              "Technology",
              "Programming",
              "AI",
              "Education",
              "LifeStyle",
            ]}
            label="Category"
            className="mb-6"
            {...register("category", {
              required: true,
            })}
          />
          {errors.category && (
            <p className="-mt-4 mb-6 text-sm text-red-600">Category is required.</p>
          )}

          <Select
            options={["Story", "Guide", "Tutorial", "Opinion", "News"]}
            label="Post Type"
            className="mb-6"
            {...register("type", {
              required: true,
            })}
          />

          <Select
            options={["active", "inactive"]}
            label="Status"
            className="mb-6"
            {...register("status", {
              required: true,
            })}
          />

          <Input
            label="Tags"
            placeholder="Design, Culture, Technology"
            className="mb-6"
            {...register("tags", { maxLength: 200 })}
          />

          <div className="mb-6 space-y-4 border-t border-[var(--border)] pt-6">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--ink-muted)]">Search preview</p>
            <Input
              label="SEO title"
              placeholder="Optional page title"
              {...register("metaTitle", { maxLength: 160 })}
            />
            <label htmlFor="meta-description" className="block text-xs font-semibold text-[var(--ink-muted)]">Meta description</label>
            <textarea
              id="meta-description"
              rows={3}
              maxLength={320}
              className="w-full border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--burgundy)]"
              placeholder="Optional search description"
              {...register("metaDescription", { maxLength: 320 })}
            />
          </div>

          <div className="mb-6">
            <label
              htmlFor="featured"
              className="flex items-start gap-4 border border-[var(--border)] bg-[var(--paper)] p-4 transition-all duration-200 hover:border-[var(--gold)]"
            >
              <input
                type="checkbox"
                id="featured"
                {...register("featured")}
                className="
          mt-1
          h-5
          w-5
          accent-pink-600
        "
              />

              <div>
                <h4 className="font-semibold text-gray-800">
                  ⭐ Featured Story
                </h4>

                <p className="text-sm text-gray-500 mt-1">
                  Display this story in the featured section on the homepage.
                </p>
              </div>
            </label>
          </div>

          <div className="mb-4 flex items-center justify-between gap-3">
            <button type="button" onClick={() => setPreviewOpen(true)} className="border-b border-[var(--ink)] pb-1 text-xs font-bold uppercase tracking-[0.12em]">
              Preview
            </button>
            <p className="text-xs text-[var(--ink-muted)]" role="status">{autosaveMessage}</p>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-none bg-[var(--burgundy)] py-4 text-xs font-bold uppercase tracking-[0.15em] text-white transition-all duration-300 hover:bg-[var(--burgundy-deep)] active:scale-[0.99]"
          >
            {isSubmitting
              ? post
                ? "Updating..."
                : "Publishing..."
              : post
                ? "Update Story"
                : "Publish Story"}
          </Button>
          {errors.root && (
            <p className="mt-4 text-center text-sm text-red-600">{errors.root.message}</p>
          )}
        </div>
        </form>
        {previewOpen && (
          <div className="fixed inset-0 z-[80] overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Story preview">
            <div className="mx-auto min-h-full max-w-4xl bg-[var(--paper)] p-6 sm:p-10">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--burgundy)]">Preview</p>
                <button type="button" onClick={() => setPreviewOpen(false)} className="text-sm underline">Close</button>
              </div>
              <article className="mx-auto max-w-2xl py-12">
                <h1 className="editorial-title text-5xl leading-[0.95] sm:text-6xl">{getValues("title") || "Untitled story"}</h1>
                {getValues("subtitle") && <p className="mt-5 text-lg text-[var(--ink-muted)]">{getValues("subtitle")}</p>}
                {imagePreview && <img src={imagePreview} alt="" className="mt-8 max-h-[520px] w-full object-cover" />}
                <div className="article-preview mt-8 prose max-w-none" dangerouslySetInnerHTML={{ __html: getValues("content") || "" }} />
              </article>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PostForm;
