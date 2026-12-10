import { gql, useQuery, useMutation, useSubscription } from "@apollo/client";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  PROPOSE_CHANGE_ORDER,
  DECLINE_CHANGE_ORDER,
  CANCEL_CHANGE_ORDER,
} from "../../context/graphql/escrowMutations";

const MESSAGE_METADATA_FIELDS = `
  price
  checkoutUrl
  status
  expiresAt
  changeOrderId
  changeOrderType
  title
  description
  evidencePhotos
`;

export const GET_CHAT_BY_ID = gql`
  query GetChatById($id: ID!) {
    getChatById(chatId: $id) {
      id
      name
      contractId
      contract {
        id
        orderRef
        status
        unboxingPhotos
        changeOrders {
          id
          status
          type
          title
          amount
          expiresAt
        }
      }
      member {
        id
        firstName
        lastName
      }
      user {
        id
        email
      }
      messages {
        id
        content
        senderId
        senderType
        type
        metadata {
          ${MESSAGE_METADATA_FIELDS}
        }
        createdAt
      }
    }
  }
`;

const CREATE_MESSAGE = gql`
  mutation CreateMessage($data: CreateMessageInput!) {
    createMessage(data: $data) {
      id
      chatId
      content
      senderId
      senderType
      type
      metadata {
        ${MESSAGE_METADATA_FIELDS}
      }
      createdAt
    }
  }
`;

const PROPOSE_PRICE = gql`
  mutation ProposePriceInChat($contractId: ID!, $price: Float!) {
    proposePriceInChat(contractId: $contractId, price: $price) {
      id
      chatId
      content
      senderId
      senderType
      type
      metadata {
        ${MESSAGE_METADATA_FIELDS}
      }
      createdAt
    }
  }
`;

const SUBSCRIBE_TO_CHAT = gql`
  subscription SubscribeToChat($data: SubscribeToChatInput!) {
    subscribeToChat(data: $data) {
      id
      chatId
      senderId
      content
      senderType
      type
      metadata {
        ${MESSAGE_METADATA_FIELDS}
      }
      createdAt
    }
  }
`;

const MESSAGE_UPDATED = gql`
  subscription MessageUpdated($data: SubscribeToChatInput!) {
    messageUpdated(data: $data) {
      id
      chatId
      senderId
      content
      senderType
      type
      metadata {
        ${MESSAGE_METADATA_FIELDS}
      }
      createdAt
    }
  }
`;

/**
 * Shared hook for both ChatDashboardMember and ChatDashboardUser.
 * @param {string} senderType - "MEMBER" or "USER"
 */
const useChatDashboard = (senderType) => {
  const { id } = useParams();

  const { data, loading, error, refetch } = useQuery(GET_CHAT_BY_ID, {
    variables: { id },
    skip: !id,
  });

  const [createMessage] = useMutation(CREATE_MESSAGE);
  const [proposePriceMutation] = useMutation(PROPOSE_PRICE);
  const [proposeChangeOrderMutation] = useMutation(PROPOSE_CHANGE_ORDER);
  const [declineChangeOrderMutation] = useMutation(DECLINE_CHANGE_ORDER);
  const [cancelChangeOrderMutation] = useMutation(CANCEL_CHANGE_ORDER);

  const { data: subscriptionData } = useSubscription(SUBSCRIBE_TO_CHAT, {
    variables: { data: { chatId: id } },
    skip: !id,
  });

  const { data: updateData } = useSubscription(MESSAGE_UPDATED, {
    variables: { data: { chatId: id } },
    skip: !id,
  });

  const [isSending, setIsSending] = useState(false);
  const [isProposing, setIsProposing] = useState(false);
  const [isProposingChangeOrder, setIsProposingChangeOrder] = useState(false);
  const [messages, setMessages] = useState([]);

  // Merge initial / refetched query messages, updating existing IDs and sorted by createdAt
  useEffect(() => {
    if (data?.getChatById?.messages) {
      setMessages((prev) => {
        const byId = new Map(prev.map((m) => [m.id, m]));
        for (const msg of data.getChatById.messages) {
          byId.set(msg.id, msg);
        }
        return Array.from(byId.values()).sort(
          (a, b) => Number(a.createdAt) - Number(b.createdAt)
        );
      });
    }
  }, [data]);

  // Append incoming subscription messages, deduped
  useEffect(() => {
    if (subscriptionData?.subscribeToChat) {
      const incoming = subscriptionData.subscribeToChat;
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [...prev, incoming];
      });
      if (incoming.type === "CHANGE_ORDER_PROPOSAL") {
        refetch();
      }
    }
  }, [subscriptionData, refetch]);

  // Update existing messages when their status changes (e.g. superseded, paid, declined, canceled)
  useEffect(() => {
    if (updateData?.messageUpdated) {
      const updated = updateData.messageUpdated;
      setMessages((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
      if (updated.type === "CHANGE_ORDER_PROPOSAL") {
        refetch();
      }
    }
  }, [updateData, refetch]);

  // Mark current chat as read and notify listeners
  useEffect(() => {
    if (id) {
      try {
        localStorage.setItem(`last_read_chat_${id}`, String(Date.now()));
        window.dispatchEvent(new CustomEvent("chat_read", { detail: { chatId: id } }));
      } catch (e) {
        // ignore
      }
    }
  }, [id, messages]);

  const sendMessage = async (content) => {
    setIsSending(true);
    try {
      await createMessage({
        variables: { data: { chatId: id, content, senderType } },
      });
    } catch (err) {
      console.error("Error sending message:", err);
    } finally {
      setIsSending(false);
    }
  };

  const proposePrice = async (price) => {
    const contractId = data?.getChatById?.contractId;
    if (!contractId) throw new Error("No contract associated with this chat");
    setIsProposing(true);
    try {
      await proposePriceMutation({
        variables: { contractId, price },
      });
    } catch (err) {
      console.error("Error proposing price:", err);
      throw err;
    } finally {
      setIsProposing(false);
    }
  };

  const proposeChangeOrder = async (input) => {
    const contractId = input?.contractId || data?.getChatById?.contractId;
    if (!contractId) throw new Error("No contract associated with this chat");
    setIsProposingChangeOrder(true);
    try {
      const result = await proposeChangeOrderMutation({
        variables: { input: { ...input, contractId } },
        refetchQueries: id ? [{ query: GET_CHAT_BY_ID, variables: { id } }] : [],
        awaitRefetchQueries: true,
      });
      return result?.data?.proposeChangeOrder;
    } catch (err) {
      console.error("Error proposing change order:", err);
      throw err;
    } finally {
      setIsProposingChangeOrder(false);
    }
  };

  const declineChangeOrder = async (changeOrderId, reason) => {
    const contractId = data?.getChatById?.contractId;
    if (!contractId) throw new Error("No contract associated with this chat");
    try {
      const result = await declineChangeOrderMutation({
        variables: {
          contractId,
          changeOrderId,
          reason: reason?.trim() ? reason.trim() : null,
        },
        refetchQueries: id ? [{ query: GET_CHAT_BY_ID, variables: { id } }] : [],
        awaitRefetchQueries: true,
      });
      return result?.data?.declineChangeOrder;
    } catch (err) {
      console.error("Error declining change order:", err);
      throw err;
    }
  };

  const cancelChangeOrder = async (changeOrderId) => {
    const contractId = data?.getChatById?.contractId;
    if (!contractId) throw new Error("No contract associated with this chat");
    try {
      const result = await cancelChangeOrderMutation({
        variables: { contractId, changeOrderId },
        refetchQueries: id ? [{ query: GET_CHAT_BY_ID, variables: { id } }] : [],
        awaitRefetchQueries: true,
      });
      return result?.data?.cancelChangeOrder;
    } catch (err) {
      console.error("Error canceling change order:", err);
      throw err;
    }
  };

  return {
    chatId: id,
    chat: data?.getChatById,
    loading,
    error,
    messages,
    isSending,
    isProposing,
    isProposingChangeOrder,
    setIsSending,
    sendMessage,
    proposePrice,
    proposeChangeOrder,
    declineChangeOrder,
    cancelChangeOrder,
  };
};

export default useChatDashboard;
