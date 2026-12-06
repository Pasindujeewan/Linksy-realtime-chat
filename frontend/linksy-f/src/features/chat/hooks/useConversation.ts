import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  leaveConversation,
  joinConversation,
  markConversationRead,
  sendConversationMessage,
} from "../services/chatSocket";
import {
  deleteConversation,
  getConversationMessages,
} from "../services/chatApi";
import {
  parseConversationMessage,
  type ConversationMessage,
  type MessageCursor,
} from "../types";
import { useChatSocket } from "../../../contexts/ChatSocketContext";
import { useMessageNotifications } from "../../../contexts/MessageNotificationContext";

type ConnectionStatus = "connecting" | "ready" | "error";

const EMPTY_MESSAGES: ConversationMessage[] = [];

function useScopedState<T>(
  scope: object,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [storedValue, setStoredValue] = useState({ scope, value: initialValue });
  const value = storedValue.scope === scope ? storedValue.value : initialValue;

  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    (nextValue) => {
      setStoredValue((current) => {
        const currentValue =
          current.scope === scope ? current.value : initialValue;
        return {
          scope,
          value:
            typeof nextValue === "function"
              ? (nextValue as (previousValue: T) => T)(currentValue)
              : nextValue,
        };
      });
    },
    [initialValue, scope],
  );

  return [value, setValue];
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function mergeMessages(
  currentMessages: ConversationMessage[],
  newMessages: ConversationMessage[],
): ConversationMessage[] {
  const messagesById = new Map<string, ConversationMessage>();
  for (const message of currentMessages) {
    messagesById.set(message.id, message);
  }
  for (const message of newMessages) {
    if (!messagesById.has(message.id)) {
      messagesById.set(message.id, message);
    }
  }

  return [...messagesById.values()].sort(
    (left, right) =>
      (left.createdAt ?? "").localeCompare(right.createdAt ?? "") ||
      left.id.localeCompare(right.id),
  );
}

export function useConversation(recipientId: string, currentUserId: string) {
  const { socket, connectionError } = useChatSocket();
  const { setActiveConversationId } = useMessageNotifications();
  const [retryCount, setRetryCount] = useState(0);
  const stateScope = useMemo(
    () => ({ currentUserId, recipientId, retryCount, socket }),
    [currentUserId, recipientId, retryCount, socket],
  );
  const [messages, setMessages] = useScopedState(stateScope, EMPTY_MESSAGES);
  const [conversationId, setConversationId] = useScopedState<string | null>(
    stateScope,
    null,
  );
  const [connectionStatus, setConnectionStatus] = useScopedState<ConnectionStatus>(
    stateScope,
    "connecting",
  );
  const [error, setError] = useScopedState<string | null>(stateScope, null);
  const [hasMoreMessages, setHasMoreMessages] = useScopedState(
    stateScope,
    false,
  );
  const [messageCursor, setMessageCursor] =
    useScopedState<MessageCursor | null>(stateScope, null);
  const [isLoadingOlderMessages, setIsLoadingOlderMessages] = useScopedState(
    stateScope,
    false,
  );
  const currentConversationIdRef = useRef<string | null>(null);
  const currentRecipientIdRef = useRef<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    let activeConversationId: string | null = null;
    currentRecipientIdRef.current = recipientId;
    currentConversationIdRef.current = null;
    setActiveConversationId(null);

    if (!socket) {
      return () => {
        isCurrent = false;
      };
    }
    const chatSocket = socket;

    function addMessage(payload: unknown) {
      const message = parseConversationMessage(payload);
      if (!message) {
        console.warn("[chat] message:new received an invalid payload", payload);
        return;
      }

      console.info("[chat] message:new received", {
        messageId: message.id,
        messageConversationId: message.conversationId,
        activeConversationId,
      });

      if (message.conversationId !== activeConversationId) {
        console.warn("[chat] Ignoring message for a different conversation", {
          messageId: message.id,
          messageConversationId: message.conversationId,
          activeConversationId,
        });
        return;
      }

      setMessages((currentMessages) =>
        mergeMessages(currentMessages, [message]),
      );

      if (message.senderId !== currentUserId) {
        void markConversationRead(chatSocket, message.conversationId).catch(
          (readError) =>
            console.error("Failed to mark conversation as read:", readError),
        );
      }
    }

    function handleMessageRead(payload: unknown) {
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("conversationId" in payload) ||
        typeof payload.conversationId !== "string" ||
        payload.conversationId !== activeConversationId ||
        !("userId" in payload) ||
        typeof payload.userId !== "string"
      ) {
        return;
      }

      const readConversationId = payload.conversationId;
      const readerId = payload.userId;
      setMessages((currentMessages) =>
        currentMessages.map((message) =>
          message.conversationId === readConversationId &&
          message.senderId === currentUserId
            ? {
                ...message,
                readBy: [...new Set([...(message.readBy ?? []), readerId])],
              }
            : message,
        ),
      );
    }

    async function joinActiveConversation() {
      if (!chatSocket.connected) return;
      setConnectionStatus("connecting");
      try {
        const joinedConversationId = await joinConversation(
          chatSocket,
          recipientId,
        );
        if (!isCurrent || !chatSocket.connected) {
          if (
            !isCurrent &&
            chatSocket.connected &&
            currentRecipientIdRef.current !== recipientId
          ) {
            void leaveConversation(chatSocket, joinedConversationId).catch(
              (leaveError) =>
                console.error("Failed to leave conversation:", leaveError),
            );
          }
          return;
        }

        activeConversationId = joinedConversationId;
        currentConversationIdRef.current = joinedConversationId;
        setActiveConversationId(joinedConversationId);
        setConversationId(joinedConversationId);
        console.info("[chat] joined conversation", {
          socketId: chatSocket.id,
          conversationId: joinedConversationId,
          recipientId,
        });
        const history = await getConversationMessages(joinedConversationId);
        if (
          !isCurrent ||
          !chatSocket.connected ||
          activeConversationId !== joinedConversationId
        ) {
          return;
        }

        setMessages((currentMessages) =>
          mergeMessages(currentMessages, history.messages),
        );
        setHasMoreMessages(history.hasMore);
        setMessageCursor(history.nextCursor);
        setConnectionStatus("ready");
        setError(null);
        void markConversationRead(chatSocket, joinedConversationId).catch(
          (readError) =>
            console.error("Failed to mark conversation as read:", readError),
        );
      } catch (joinError) {
        if (!isCurrent) return;
        setConnectionStatus("error");
        setError(
          errorMessage(joinError, "We couldn't join this conversation."),
        );
      }
    }

    function handleConnect() {
      void joinActiveConversation();
    }

    function handleDisconnect() {
      if (!isCurrent) return;
      activeConversationId = null;
      currentConversationIdRef.current = null;
      setActiveConversationId(null);
      setConversationId(null);
      setConnectionStatus("connecting");
    }

    function handleConnectError(connectError: Error) {
      if (!isCurrent) return;
      setConnectionStatus("error");
      setError(connectError.message || "We couldn't connect to the chat.");
    }

    chatSocket.on("connect", handleConnect);
    chatSocket.on("disconnect", handleDisconnect);
    chatSocket.on("connect_error", handleConnectError);
    chatSocket.on("message:new", addMessage);
    chatSocket.on("message:read", handleMessageRead);
    console.info("[chat] listening for message:new", {
      socketId: chatSocket.id,
      connected: chatSocket.connected,
      recipientId,
    });
    if (chatSocket.connected) {
      void joinActiveConversation();
    }

    return () => {
      isCurrent = false;
      chatSocket.off("connect", handleConnect);
      chatSocket.off("disconnect", handleDisconnect);
      chatSocket.off("connect_error", handleConnectError);
      chatSocket.off("message:new", addMessage);
      chatSocket.off("message:read", handleMessageRead);
      if (
        activeConversationId &&
        currentConversationIdRef.current === activeConversationId &&
        chatSocket.connected
      ) {
        void leaveConversation(chatSocket, activeConversationId).catch(
          (leaveError) =>
            console.error("Failed to leave conversation:", leaveError),
        );
      }
      currentConversationIdRef.current = null;
      setActiveConversationId(null);
      if (currentRecipientIdRef.current === recipientId) {
        currentRecipientIdRef.current = null;
      }
    };
  }, [
    currentUserId,
    recipientId,
    retryCount,
    setActiveConversationId,
    setConnectionStatus,
    setConversationId,
    setError,
    setHasMoreMessages,
    setMessageCursor,
    setMessages,
    socket,
  ]);

  const retry = useCallback(() => {
    setRetryCount((currentCount) => currentCount + 1);
    socket?.connect();
  }, [socket]);

  const loadOlderMessages = useCallback(async () => {
    if (
      !conversationId ||
      !messageCursor ||
      !hasMoreMessages ||
      isLoadingOlderMessages
    ) {
      return;
    }

    setIsLoadingOlderMessages(true);
    try {
      const history = await getConversationMessages(
        conversationId,
        messageCursor,
      );
      if (currentConversationIdRef.current !== conversationId) return;
      setMessages((currentMessages) =>
        mergeMessages(currentMessages, history.messages),
      );
      setHasMoreMessages(history.hasMore);
      setMessageCursor(history.nextCursor);
    } catch (historyError) {
      if (currentConversationIdRef.current === conversationId) {
        setError(
          errorMessage(historyError, "We couldn't load older messages."),
        );
      }
    } finally {
      if (currentConversationIdRef.current === conversationId) {
        setIsLoadingOlderMessages(false);
      }
    }
  }, [
    conversationId,
    hasMoreMessages,
    isLoadingOlderMessages,
    messageCursor,
    setError,
    setHasMoreMessages,
    setIsLoadingOlderMessages,
    setMessageCursor,
    setMessages,
  ]);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!socket?.connected || !conversationId) {
        throw new Error("The conversation is not connected yet.");
      }

      const message = await sendConversationMessage(
        socket,
        conversationId,
        content,
      );
      setMessages((currentMessages) =>
        mergeMessages(currentMessages, [message]),
      );
    },
    [conversationId, setMessages, socket],
  );

  const clearConversation = useCallback(async () => {
    if (!conversationId) {
      throw new Error("The conversation is not ready to be cleared.");
    }

    if (socket?.connected) {
      await leaveConversation(socket, conversationId);
    }

    try {
      await deleteConversation(conversationId);
    } catch (deleteError) {
      if (socket?.connected && currentRecipientIdRef.current === recipientId) {
        try {
          await joinConversation(socket, recipientId);
        } catch (joinError) {
          console.error(
            "Failed to rejoin conversation after clear error:",
            joinError,
          );
        }
      }
      throw deleteError;
    }

    if (currentRecipientIdRef.current !== recipientId) return;

    if (currentConversationIdRef.current === conversationId) {
      currentConversationIdRef.current = null;
    }
    setMessages([]);
    setHasMoreMessages(false);
    setMessageCursor(null);
    setRetryCount((currentCount) => currentCount + 1);
  }, [
    conversationId,
    recipientId,
    setHasMoreMessages,
    setMessageCursor,
    setMessages,
    socket,
  ]);

  const displayedConnectionStatus =
    socket && !socket.connected && connectionError
      ? "error"
      : connectionStatus;
  const displayedError =
    socket && !socket.connected && connectionError ? connectionError : error;

  return {
    messages,
    conversationId,
    connectionStatus: displayedConnectionStatus,
    error: displayedError,
    retry,
    clearConversation,
    sendMessage,
    hasMoreMessages,
    isLoadingOlderMessages,
    loadOlderMessages,
  };
}
