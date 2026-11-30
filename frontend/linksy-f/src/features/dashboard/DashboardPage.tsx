import {
  Compass,
  House,
  LogOut,
  MessageCircle,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import ChatUserList from "./ChatUserList";
import RecentChats from "./RecentChats";
import { useUser } from "../../contexts/UserContext";
import { useToast } from "../../contexts/ToastContext";
import "./DashboardPage.css";

export default function DashboardPage() {
  const { user, isLoadingProfile, logout } = useUser();
  const navigate = useNavigate();
  const toast = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (!user) return null;

  const displayName = user.username;
  const avatarUrl = user.avatarUrl;

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      toast.success("You’ve been logged out.");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "We couldn't log you out. Please try again.",
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="dashboard-shell">
      <div className="dashboard-app">
        <nav className="dashboard-rail" aria-label="Main navigation">
          <Link to="/dashboard" className="dashboard-brand">
            <img
              src="/linksy-logo.svg"
              alt=""
              aria-hidden="true"
              className="dashboard-brand-mark"
            />
            <span>Linksy</span>
          </Link>
          <div className="dashboard-rail-links">
            <Link
              to="/dashboard"
              aria-label="Dashboard"
              title="Dashboard"
              className="dashboard-rail-link dashboard-rail-link-active"
            >
              <House aria-hidden="true" />
            </Link>
            <a
              href="#recent-chats-heading"
              aria-label="Recent chats"
              title="Recent chats"
              className="dashboard-rail-link"
            >
              <MessageCircle aria-hidden="true" />
            </a>
            <a
              href="#people-heading"
              aria-label="Find people"
              title="Find people"
              className="dashboard-rail-link"
            >
              <UsersRound aria-hidden="true" />
            </a>
          </div>
          <div className="dashboard-rail-bottom">
            <Link
              to="/profile"
              aria-label="View your profile"
              title="View your profile"
              className="dashboard-avatar-link"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="dashboard-header-avatar" />
              ) : (
                <span
                  aria-hidden="true"
                  className="dashboard-header-avatar dashboard-avatar-fallback"
                >
                  <UserRound />
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              aria-label={isLoggingOut ? "Logging out" : "Log out"}
              title={isLoggingOut ? "Logging out…" : "Log out"}
              className="dashboard-rail-link dashboard-logout"
            >
              <LogOut aria-hidden="true" />
            </button>
          </div>
        </nav>

        <aside className="dashboard-sidebar" aria-label="Your conversations">
          <div className="dashboard-sidebar-top">
            <p className="dashboard-eyebrow">YOUR INBOX</p>
            <h1>Messages</h1>
            <p>Pick up where you left off.</p>
          </div>
          <RecentChats />
        </aside>

        <section className="dashboard-main">
          <header className="dashboard-header">
            <div className="dashboard-header-copy">
              <p className="dashboard-eyebrow">YOUR LINKSY SPACE</p>
              <h2>Good to see you, {displayName}.</h2>
            </div>
            <div className="dashboard-header-actions">
              <span className="dashboard-header-caption">Signed in as</span>
              <span className="dashboard-header-name">{displayName}</span>
            </div>
          </header>

          <div className="dashboard-content">
            {isLoadingProfile && (
              <p role="status" className="dashboard-loading">
                Loading your profile…
              </p>
            )}
            <div className="dashboard-discovery-heading">
              <div>
                <span className="dashboard-discovery-icon">
                  <Compass aria-hidden="true" />
                </span>
                <div>
                  <p className="dashboard-card-kicker">MEET THE COMMUNITY</p>
                  <h3>Find your next conversation</h3>
                  <p>Search for someone and say hello.</p>
                </div>
              </div>
            </div>
            <ChatUserList />
          </div>
        </section>
      </div>
    </main>
  );
}
