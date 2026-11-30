import {
  ArrowLeft,
  House,
  LogOut,
  MessageCircle,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import ConversationChat from "../chat/components/ConversationChat";
import { useChatSocket } from "../../contexts/ChatSocketContext";
import ChatUserList from "./ChatUserList";
import RecentChats from "./RecentChats";
import { useUser } from "../../contexts/UserContext";
import { useToast } from "../../contexts/ToastContext";
import type { DirectoryUser } from "../../types/auth";
import "./DashboardPage.css";

export default function DashboardPage() {
  const { user, isLoadingProfile, logout } = useUser();
  const { onlineUserIds } = useChatSocket();
  const navigate = useNavigate();
  const toast = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [selectedContact, setSelectedContact] =
    useState<DirectoryUser | null>(null);

  if (!user) return null;

  const displayName = user.username;
  const avatarUrl = user.avatarUrl;
  const isContactOnline = selectedContact
    ? onlineUserIds.has(selectedContact.id)
    : false;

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
      <div
        className={`dashboard-app ${
          selectedContact ? "dashboard-app-chat-selected" : ""
        }`}
      >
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
          <RecentChats
            onSelectChat={(participant) => setSelectedContact(participant)}
            selectedUserId={selectedContact?.id}
          />
          <ChatUserList
            onSelectUser={(contact) => setSelectedContact(contact)}
            selectedUserId={selectedContact?.id}
          />
        </aside>

        <section className="dashboard-main">
          <header className="dashboard-header">
            {selectedContact ? (
              <div className="dashboard-conversation-header">
                <button
                  type="button"
                  className="dashboard-mobile-back"
                  aria-label="Back to conversations"
                  onClick={() => setSelectedContact(null)}
                >
                  <ArrowLeft aria-hidden="true" />
                </button>
                {selectedContact.avatarUrl ? (
                  <img
                    src={selectedContact.avatarUrl}
                    alt=""
                    className="dashboard-conversation-avatar"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="dashboard-conversation-avatar dashboard-avatar-fallback"
                  >
                    <UserRound />
                  </span>
                )}
                <div className="dashboard-conversation-identity">
                  <h2>{selectedContact.username}</h2>
                  <p>
                    <span
                      aria-hidden="true"
                      className={`dashboard-conversation-presence ${
                        isContactOnline ? "dashboard-conversation-presence-online" : ""
                      }`}
                    />
                    {isContactOnline ? "Online" : "Linksy member"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="dashboard-header-copy">
                <p className="dashboard-eyebrow">YOUR LINKSY SPACE</p>
                <h2>Good to see you, {displayName}.</h2>
              </div>
            )}
          </header>

          <div
            className={`dashboard-content ${
              selectedContact ? "dashboard-content-chat" : ""
            }`}
          >
            {isLoadingProfile && (
              <p role="status" className="dashboard-loading">
                Loading your profile…
              </p>
            )}
            {selectedContact ? (
              <ConversationChat
                key={selectedContact.id}
                recipientId={selectedContact.id}
                currentUserId={user.id}
                recipientName={selectedContact.username}
              />
            ) : (
              <div className="dashboard-chat-empty">
                <span className="dashboard-empty-chat-icon">
                  <MessageCircle aria-hidden="true" />
                </span>
                <h2>Your conversations, all in one place</h2>
                <p>
                  Choose a recent chat or pick someone from the community to
                  start talking.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
