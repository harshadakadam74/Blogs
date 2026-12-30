const configuredApiBase = import.meta.env.DEV
  ? ""
  : import.meta.env.VITE_API_BASE_URL || "";
const API_BASE_URL = configuredApiBase.replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest(path, options = {}) {
  const { body, headers = {}, ...requestOptions } = options;
  const isFormData = body instanceof FormData;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      ...requestOptions,
      credentials: "include",
      headers: {
        ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      ...(body !== undefined
        ? { body: isFormData ? body : JSON.stringify(body) }
        : {}),
    });
  } catch {
    throw new ApiError(
      "Cannot reach the Scriptora server. Start it and check its MongoDB connection.",
      0,
    );
  }

  const responseText = response.status === 204 ? "" : await response.text();
  let responseBody = null;
  if (responseText) {
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      if (!response.ok) {
        const message =
          import.meta.env.DEV && response.status === 502
            ? "Backend is unavailable on port 8787. Start scriptora-ai-server and check its MongoDB connection."
            : `API returned HTTP ${response.status} with an invalid response.`;
        throw new ApiError(message, response.status);
      }
      throw new ApiError("The API returned an invalid response.", response.status);
    }
  }

  if (!response.ok) {
    throw new ApiError(
      responseBody?.error || "The request could not be completed.",
      response.status,
    );
  }
  return responseBody;
}

function queryString(values) {
  const query = new URLSearchParams(values);
  return query.toString();
}

const apiService = {
  createPost: (data) => apiRequest("/posts", { method: "POST", body: data }),
  updatePost: (id, data) =>
    apiRequest(`/posts/${encodeURIComponent(id)}`, { method: "PUT", body: data }),
  deletePost: async (id) => {
    await apiRequest(`/posts/${encodeURIComponent(id)}`, { method: "DELETE" });
    return true;
  },
  getPost: (id) =>
    apiRequest(`/posts/${encodeURIComponent(id)}`),
  getPostEngagement: (id) =>
    apiRequest(`/posts/${encodeURIComponent(id)}/engagement`),
  getPosts: (params = {}) => apiRequest(`/posts${Object.keys(params).length ? `?${queryString(params)}` : ""}`),
  getFeaturedPosts: () => apiRequest("/posts/featured"),
  getPopularWriters: () => apiRequest("/writers/popular"),
  toggleFeatured: (id, featured) =>
    apiRequest(`/posts/${encodeURIComponent(id)}/featured`, {
      method: "PATCH",
      body: { featured },
    }),

  uploadFile: (file) => uploadImage(file, "post"),
  uploadAvatar: (file) => uploadImage(file, "avatar"),
  deleteFile: async (id) => {
    await apiRequest(`/files/${encodeURIComponent(id)}`, { method: "DELETE" });
    return true;
  },
  deleteAvatar: (id) => apiService.deleteFile(id),
  getFilePreview: (id) => `${API_BASE_URL}/api/files/${encodeURIComponent(id)}`,
  getAvatarPreview: (id) => apiService.getFilePreview(id),

  updateUserName: (id, name) =>
    apiRequest("/users/me", { method: "PATCH", body: { id, name } }),
  updateUserBio: (bio) =>
    apiRequest("/users/me", { method: "PATCH", body: { bio } }),
  updateUserProfile: (data) =>
    apiRequest("/users/me", { method: "PATCH", body: data }),
  updateUserAvatar: (id, avatar) =>
    apiRequest("/users/me", { method: "PATCH", body: { id, avatar } }),

  addLike: (postId) => apiRequest("/likes", { method: "POST", body: { postId } }),
  removeLike: async (id) => {
    await apiRequest(`/likes/${encodeURIComponent(id)}`, { method: "DELETE" });
    return true;
  },
  getPostLikes: (postId) => apiRequest(`/likes?${queryString({ postId })}`),
  getUserLike: (postId) => apiRequest(`/likes?${queryString({ postId })}`),
  getUserLikes: () => apiRequest("/likes"),

  addComment: (data) => apiRequest("/comments", { method: "POST", body: data }),
  getComments: (postId) => apiRequest(`/comments?${queryString({ postId })}`),
  updateComment: (id, comment) =>
    apiRequest(`/comments/${encodeURIComponent(id)}`, { method: "PATCH", body: { comment } }),
  deleteComment: async (id) => {
    await apiRequest(`/comments/${encodeURIComponent(id)}`, { method: "DELETE" });
    return true;
  },

  getPostsByUser: (userId) =>
    apiRequest(`/posts/by-user/${encodeURIComponent(userId)}`),

  addBookmark: (postId) =>
    apiRequest("/bookmarks", { method: "POST", body: { postId } }),
  removeBookmark: async (id) => {
    await apiRequest(`/bookmarks/${encodeURIComponent(id)}`, { method: "DELETE" });
    return true;
  },
  getUserBookmark: (postId) =>
    apiRequest(`/bookmarks?${queryString({ postId })}`),
  getUserBookmarks: () => apiRequest("/bookmarks"),

  followUser: (_followerId, followingId) =>
    apiRequest("/follows", { method: "POST", body: { followingId } }),
  unfollowUser: async (id) => {
    await apiRequest(`/follows/${encodeURIComponent(id)}`, { method: "DELETE" });
    return true;
  },
  getFollow: (followerId, followingId) =>
    apiService.getUserFollow(followerId, followingId),
  getUserFollow: (_followerId, followingId) =>
    apiRequest(`/follows/check?${queryString({ followingId })}`),
  getFollowers: (userId) =>
    apiRequest(`/follows?${queryString({ followingId: userId })}`),
  getFollowing: (userId) =>
    apiRequest(`/follows?${queryString({ followerId: userId })}`),

  updateNotificationSettings: (data) =>
    apiRequest("/settings/notifications", { method: "PATCH", body: data }),
  getNotificationSettings: async () => {
    try {
      return await apiRequest("/settings/notifications");
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  },
  getNotifications: () => apiRequest("/notifications"),
  markNotificationsRead: () => apiRequest("/notifications/read", { method: "PATCH" }),
  markNotificationRead: (id) =>
    apiRequest(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" }),
  getDashboard: () => apiRequest("/dashboard"),
  subscribeNewsletter: (email) =>
    apiRequest("/newsletter", { method: "POST", body: { email } }),
};

function uploadImage(file, kind) {
  const form = new FormData();
  form.append("file", file);
  form.append("kind", kind);
  return apiRequest("/files", { method: "POST", body: form });
}

export { API_BASE_URL };
export default apiService;
