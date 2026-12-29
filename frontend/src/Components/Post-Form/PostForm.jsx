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
    },
  });

  const titleValue = useWatch({ control, name: "title" });
  const [imagePreview, setImagePreview] = useState("");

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
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  return (
    <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-5 lg:px-8">
      <div className=" rounded-4xl border border-pink-100/80 bg-linear-to-br from-pink-50 via-white to-orange-50 p-1 shadow-[0_20px_80px_-25px_rgba(217,70,239,0.35)]">
        <form
          onSubmit={handleSubmit(submit)}
          className="flex flex-col gap-4 rounded-[31px] bg-white/90 p-4 sm:p-6 lg:flex-row lg:p-8"
        >
        {/* Left Side */}
        <div className="w-full rounded-3xl border border-[#F3E8E8] bg-linear-to-br from-white via-[#fffaf7] to-[#fff5fc] p-6 shadow-sm transition-all duration-300 lg:w-2/3 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-[#DD2A7B]">
                {post ? "Edit Story" : "Create New Story"}
              </p>
              <h2 className="mt-2 text-2xl font-bold text-gray-800">
                {post ? "Update your story" : "Share your next big idea"}
              </h2>
            </div>
            <div className="rounded-full bg-[#FFF1F7] px-3 py-1 text-sm font-semibold text-[#DD2A7B]">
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
        <div className="h-fit w-full rounded-3xl border border-[#F3E8E8] bg-white/80 p-6 shadow-sm lg:w-1/3">
          <div className="mb-6 rounded-2xl bg-linear-to-r from-[#FFF7ED] to-[#FFF1F7] p-4">
            <h2 className="text-xl font-bold text-gray-800">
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
                className="
w-full
aspect-4/3
object-cover
rounded-2xl
border
border-pink-100
shadow-xl
hover:scale-[1.02]
transition-all
duration-300
"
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

          <div className="mb-6">
            <label
              htmlFor="featured"
              className="flex items-start gap-4 rounded-2xl border border-[#F8D9B8] bg-linear-to-r from-[#FFF7ED] to-[#FFF1F7] p-4 transition-all duration-200 hover:shadow-md"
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

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-linear-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] py-4 text-sm font-bold tracking-wide text-white shadow-xl transition-all duration-300 hover:brightness-110 hover:shadow-2xl active:scale-95"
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
      </div>
    </div>
  );
};

export default PostForm;
