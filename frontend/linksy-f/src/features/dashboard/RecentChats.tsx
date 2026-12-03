import { MessageCircle, UserRound, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useChatSocket } from "../../contexts/ChatSocketContext";
import { useUser } from "../../contexts/UserContext";
import {
  getRecentConversations,
} from "../chat/services/chatApi";
import {
  parseIncomingMessageNotification,
  type RecentConversation,
} from "../chat/types";

interface RecentChatsProps {
  onSelectChat: (participant: RecentConversation["participant"]) => void;
  onFindPeople?: () => void;
  onParticipantsLoaded?: (
    participantIds: string[] | null,
    status: "loading" | "loaded" | "error",
  ) => void;
  selectedUserId?: string;
}

function formatMessageTime(createdAt: string): string | null {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function RecentChats({
  onSelectChat,
  onFindPeople,
  onParticipantsLoaded,
  selectedUserId,
}: RecentChatsProps) {
  const { socket, onlineUserIds } = useChatSocket();
  const { user: currentUser } = useUser();
  const [conversations, setConversations] = useState<RecentConversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCurrentRequest = true;

    getRecentConversations()
      .then((result) => {
        if (!isCurrentRequest) return;
        setConversations(result);
        setError(null);
        onParticipantsLoaded?.(
          [...new Set(result.map(({ participant }) => participant.id))],
          "loaded",
        );
      })
      .catch((requestError: unknown) => {
        if (!isCurrentRequest) return;
        onParticipantsLoaded?.(null, "error");
        setError(
          requestError instanceof Error
            ? requestError.message
            : "We couldn't load your recent chats.",
        );
      })
      .finally(() => {
        if (isCurrentRequest) setIsLoading(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [onParticipantsLoaded, reloadCount]);

  useEffect(() => {
    if (!socket) return;

    function handleNotification(payload: unknown) {
      if (parseIncomingMessageNotification(payload)) {
        onParticipantsLoaded?.(null, "loading");
        setIsLoading(true);
        setError(null);
        setReloadCount((count) => count + 1);
      }
    }

    socket.on("notification:new", handleNotification);
    return () => {
      socket.off("notification:new", handleNotification);
    };
  }, [onParticipantsLoaded, socket]);

  return (
    <section
      aria-labelledby="recent-chats-heading"
      className="recent-chats-panel"
    >
      <div className="recent-chats-heading">
        <div>
          <p className="people-panel-kicker">PICK UP WHERE YOU LEFT OFF</p>
          <h2 id="recent-chats-heading">Recent chats</h2>
        </div>
        <a
          href="#people-heading"
          onClick={(event) => {
            if (onFindPeople) {
              event.preventDefault();
              onFindPeople();
            }
          }}
          className="recent-chats-new-link"
        >
          <UsersRound aria-hidden="true" />
          Find people
        </a>
      </div>

      {isLoading && (
        <p role="status" className="people-message">
          Loading recent chats…
        </p>
      )}

      {error && (
        <div className="people-message">
          <p role="alert" className="people-error">
            {error}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setError(null);
              onParticipantsLoaded?.(null, "loading");
              setReloadCount((count) => count + 1);
            }}
            className="people-secondary-button"
          >
            Try again
          </button>
        </div>
      )}

      {!isLoading && !error && conversations.length === 0 && (
        <div className="people-empty-state">
          <MessageCircle aria-hidden="true" />
          <h3>No conversations yet</h3>
          <p>Find someone from the community and start a conversation.</p>
          <a
            href="#people-heading"
            onClick={(event) => {
              if (onFindPeople) {
                event.preventDefault();
                onFindPeople();
              }
            }}
            className="recent-chats-empty-link"
          >
            Browse people
          </a>
        </div>
      )}

      {conversations.length > 0 && (
        <ul className="recent-chats-list">
          {conversations.map((conversation) => {
            const { participant, lastMessage } = conversation;
            const messageTime = formatMessageTime(lastMessage.createdAt);
            const preview = `${
              lastMessage.senderId === currentUser?.id ? "You: " : ""
            }${lastMessage.content}`;

            return (
              <li key={conversation.id} className="recent-chats-item">
                <button
                  type="button"
                  onClick={() => onSelectChat(participant)}
                  aria-label={`Open chat with ${participant.username}`}
                  aria-pressed={selectedUserId === participant.id}
                  className={`recent-chat-link ${
                    selectedUserId === participant.id
                      ? "recent-chat-link-selected"
                      : ""
                  }`}
                >
                  {participant.avatarUrl ? (
                    <img
                      src={participant.avatarUrl}
                      alt=""
                      className="people-user-avatar"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="people-user-avatar people-user-avatar-fallback"
                    >
                      <UserRound />
                    </span>
                  )}
                  <span className="recent-chat-details">
                    <span className="recent-chat-name">{participant.username}</span>
                    <span className="recent-chat-preview" title={preview}>
                      {preview}
                    </span>
                  </span>
                  {onlineUserIds.has(participant.id) && (
                    <span
                      aria-label="Online"
                      className="recent-chat-online-dot"
                    />
                  )}
                  {messageTime && (
                    <time
                      dateTime={lastMessage.createdAt}
                      className="recent-chat-time"
                    >
                      {messageTime}
                    </time>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
