import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

import { Provider } from "react-redux";
import store from "./Store/Store";

import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from "react-router-dom";

import App from "./App";

import Home from "./Pages/Home";
import Login from "./Pages/Login";
import Signup from "./Pages/Signup";
import AllPosts from "./Pages/AllPosts";
import Post from "./Pages/Post";
import { AuthLayout } from "./Components";
import Profile from "./Pages/Profile";
import MyPosts from "./Pages/MyPosts";
import LikedPosts from "./Pages/LikedPosts";
import Bookmarks from "./Pages/Bookmarks";
import Followers from "./Pages/Followers";
import Following from "./Pages/Following";
import Settings from "./Pages/Settings";
import AvatarSettings from "./Components/Settings/AvatarSettings";
import SecuritySettings from "./Components/Settings/SecuritySettings";
import NotificationSettings from "./Components/Settings/NotificationSettings";
import AppearanceSettings from "./Components/Settings/AppearanceSettings";
import AccountStats from "./Components/Settings/AccountStats";
import ForgotPassword from "./Pages/ForgotPassword";
import ResetPassword from "./Pages/ResetPassword";
import ChangePassword from "./Pages/ChangePassword";
import EditProfile from "./Pages/EditProfile";
import NotFound from "./Pages/NotFound";
import { AddPost, AIStudio, EditPost } from "./routeComponents";

const savedTheme = window.localStorage.getItem("scriptora-theme");
const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
document.documentElement.classList.toggle(
  "dark",
  savedTheme ? savedTheme === "dark" : prefersDark,
);

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/" element={<App />}>
      <Route index element={<Home />} />

      {/* Public Routes */}
      <Route
        path="login"
        element={
          <AuthLayout authentication={false}>
            <Login />
          </AuthLayout>
        }
      />

      <Route
        path="signup"
        element={
          <AuthLayout authentication={false}>
            <Signup />
          </AuthLayout>
        }
      />

      {/* Protected Routes */}
      <Route
        path="all-posts"
        element={<AllPosts />}
      />

      <Route
        path="profile"
        element={
          <AuthLayout authentication={true}>
            <Profile />
          </AuthLayout>
        }
      />
      <Route
        path="profile/posts"
        element={
          <AuthLayout authentication={true}>
            <MyPosts />
          </AuthLayout>
        }
      />
      <Route
        path="profile/likes"
        element={
          <AuthLayout authentication={true}>
            <LikedPosts />
          </AuthLayout>
        }
      />
      <Route
        path="profile/bookmarks"
        element={
          <AuthLayout authentication={true}>
            <Bookmarks />
          </AuthLayout>
        }
      />
      <Route
        path="profile/followers"
        element={
          <AuthLayout authentication={true}>
            <Followers />
          </AuthLayout>
        }
      />
      <Route
        path="profile/following"
        element={
          <AuthLayout authentication={true}>
            <Following />
          </AuthLayout>
        }
      />

      <Route
        path="add-post"
        element={
          <AuthLayout authentication={true}>
            <AddPost />
          </AuthLayout>
        }
      />

      <Route
        path="ai-studio"
        element={
          <AuthLayout authentication={true}>
            <AIStudio />
          </AuthLayout>
        }
      />

      <Route
        path="post/:slug"
        element={<Post />}
      />

      <Route
        path="edit-post/:slug"
        element={
          <AuthLayout authentication={true}>
            <EditPost />
          </AuthLayout>
        }
      />


      <Route
        path="settings"
        element={
          <AuthLayout authentication={true}>
            <Settings />
          </AuthLayout>
        }
      />

      <Route
        path="settings/avatar"
        element={
          <AuthLayout authentication={true}>
            <AvatarSettings />
          </AuthLayout>
        }
      />
      <Route
        path="settings/security"
        element={
          <AuthLayout authentication={true}>
            <SecuritySettings />
          </AuthLayout>
        }
      />
      <Route
        path="settings/notifications"
        element={
          <AuthLayout authentication={true}>
            <NotificationSettings />
          </AuthLayout>
        }
      />
      <Route
        path="settings/appearance"
        element={
          <AuthLayout authentication={true}>
            <AppearanceSettings />
          </AuthLayout>
        }
      />
      <Route
        path="settings/stats"
        element={
          <AuthLayout authentication={true}>
            <AccountStats />
          </AuthLayout>
        }
      />

      <Route
        path="/forgot-password"
        element={
          <AuthLayout authentication={false}>
            <ForgotPassword />
          </AuthLayout>
        }
      />

      <Route
        path="/reset-password"
        element={
          <AuthLayout authentication={false}>
            <ResetPassword />
          </AuthLayout>
        }
      />

      <Route
      path="/change-password"
      element={
        <AuthLayout authentication={true}>
          <ChangePassword/>
        </AuthLayout>
      }
      />

       <Route
      path="/edit-profile"
      element={
        <AuthLayout authentication={true}>
          <EditProfile/>
        </AuthLayout>
      }
      />

      <Route path="*" element={<NotFound />} />

    </Route>,
  ),
);
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center" role="status">Loading Scriptora...</div>}>
        <RouterProvider router={router} />
      </Suspense>
    </Provider>
  </StrictMode>,
);
