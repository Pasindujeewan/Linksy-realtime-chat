import {
  ArrowLeft,
  House,
  LogOut,
  MessageCircle,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useCallback, useState } from "react";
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
  const [activeSection, setActiveSection] = useState<"inbox" | "community">(
    "inbox",
  );
  const [inboxParticipants, setInboxParticipants] = useState<
    | { status: "loading" }
    | { status: "ready"; ids: ReadonlySet<string> }
    | { status: "error" }
  >({ status: "loading" });
  const handleInboxParticipantsLoaded = useCallback(
    (
      participantIds: string[] | null,
      status: "loading" | "loaded" | "error",
    ) => {
      if (status === "loaded" && participantIds) {
        setInboxParticipants({
          status: "ready",
          ids: new Set(participantIds),
        });
        return;
      }

      setInboxParticipants(
        status === "loading" ? { status: "loading" } : { status: "error" },
      );
    },
    [],
  );

  if (!user) return null;

  const displayName = user.username;
  const avatarUrl = user.avatarUrl;
  const isContactOnline = selectedContact
    ? onlineUserIds.has(selectedContact.id)
    : false;

  function showSection(section: "inbox" | "community") {
    setSelectedContact(null);
    setActiveSection(section);
  }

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
              onClick={() => showSection("inbox")}
              aria-label="Dashboard"
              title="Dashboard"
              aria-current={activeSection === "inbox" ? "page" : undefined}
              className={`dashboard-rail-link ${
                activeSection === "inbox" ? "dashboard-rail-link-active" : ""
              }`}
            >
              <House aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => showSection("inbox")}
              aria-label="Inbox"
              title="Inbox"
              aria-pressed={activeSection === "inbox"}
              className="dashboard-rail-link"
            >
              <MessageCircle aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => showSection("community")}
              aria-label="Community"
              title="Community"
              aria-pressed={activeSection === "community"}
              className={`dashboard-rail-link ${
                activeSection === "community"
                  ? "dashboard-rail-link-active"
                  : ""
              }`}
            >
              <UsersRound aria-hidden="true" />
            </button>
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

        <aside
          className="dashboard-sidebar"
          aria-label={
            activeSection === "inbox" ? "Your inbox" : "Community members"
          }
        >
          <nav className="dashboard-mobile-tabs" aria-label="Chat categories">
            <button
              type="button"
              onClick={() => showSection("inbox")}
              aria-pressed={activeSection === "inbox"}
              className={`dashboard-mobile-tab ${
                activeSection === "inbox" ? "dashboard-mobile-tab-active" : ""
              }`}
            >
              Recent
            </button>
            <button
              type="button"
              onClick={() => showSection("community")}
              aria-pressed={activeSection === "community"}
              className={`dashboard-mobile-tab ${
                activeSection === "community"
                  ? "dashboard-mobile-tab-active"
                  : ""
              }`}
            >
              Community
            </button>
          </nav>
          <div className="dashboard-sidebar-top">
            <p className="dashboard-eyebrow">
              {activeSection === "inbox" ? "YOUR INBOX" : "THE COMMUNITY"}
            </p>
            <h1>{activeSection === "inbox" ? "Messages" : "Community"}</h1>
            <p>
              {activeSection === "inbox"
                ? "Pick up where you left off."
                : "Find members who aren’t already in your inbox."}
            </p>
          </div>
          <div hidden={activeSection !== "inbox"}>
            <RecentChats
              onSelectChat={(participant) => setSelectedContact(participant)}
              onFindPeople={() => showSection("community")}
              onParticipantsLoaded={handleInboxParticipantsLoaded}
              selectedUserId={selectedContact?.id}
            />
          </div>
          {activeSection === "community" &&
            (inboxParticipants.status === "ready" ? (
              <ChatUserList
                onSelectUser={(contact) => setSelectedContact(contact)}
                selectedUserId={selectedContact?.id}
                inboxParticipantIds={inboxParticipants.ids}
              />
            ) : (
              <p
                role={inboxParticipants.status === "error" ? "alert" : "status"}
                className="people-message"
              >
                {inboxParticipants.status === "error"
                  ? "Your inbox couldn’t be checked. Return to Inbox and try again before browsing the community."
                  : "Checking your inbox before loading community members…"}
              </p>
            ))}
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
