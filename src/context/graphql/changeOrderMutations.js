import { gql } from "@apollo/client";

export const CHANGE_ORDER_FIELDS = gql`
  fragment ChangeOrderFields on ChangeOrder {
    id
    type
    title
    description
    evidencePhotos
    amount
    platformFee
    payoutAmount
    taxFee
    capturedCents
    refundedCents
    status
    checkoutUrl
    stripeCheckoutSessionId
    stripePaymentIntentId
    stripeRefundIds
    messageId
    proposedBy
    proposedAt
    expiresAt
    respondedAt
    declineReason
  }
`;

export const PROPOSE_CHANGE_ORDER = gql`
  mutation ProposeChangeOrder($input: ProposeChangeOrderInput!) {
    proposeChangeOrder(input: $input) {
      ...ChangeOrderFields
    }
  }
  ${CHANGE_ORDER_FIELDS}
`;

export const DECLINE_CHANGE_ORDER = gql`
  mutation DeclineChangeOrder($contractId: ID!, $changeOrderId: ID!, $reason: String) {
    declineChangeOrder(contractId: $contractId, changeOrderId: $changeOrderId, reason: $reason)
  }
`;

export const CANCEL_CHANGE_ORDER = gql`
  mutation CancelChangeOrder($contractId: ID!, $changeOrderId: ID!) {
    cancelChangeOrder(contractId: $contractId, changeOrderId: $changeOrderId)
  }
`;
