import { apiRequest, ApiError } from "./api";

export class AuthService {
  async createAccount(data) {
    const response = await apiRequest("/auth/signup", {
      method: "POST",
      body: data,
    });
    return response.user;
  }

  async login(data) {
    return apiRequest("/auth/login", { method: "POST", body: data });
  }

  async getCurrentUser() {
    try {
      const response = await apiRequest("/auth/me");
      return response.user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  }

  async logout() {
    return apiRequest("/auth/logout", { method: "POST" });
  }

  async resetPassword(email) {
    return apiRequest("/auth/forgot-password", {
      method: "POST",
      body: { email },
    });
  }

  async completePasswordReset(token, password) {
    return apiRequest("/auth/reset-password", {
      method: "POST",
      body: { token, password },
    });
  }

  async updatePassword(newPassword, oldPassword) {
    return apiRequest("/auth/password", {
      method: "PATCH",
      body: { newPassword, oldPassword },
    });
  }
}

const authService = new AuthService();

export default authService;
