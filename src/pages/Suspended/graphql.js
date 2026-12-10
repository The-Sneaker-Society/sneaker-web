import { gql } from "@apollo/client";

export const MY_ACCOUNT_STATUS = gql`
  query MyAccountStatus {
    myAccountStatus {
      isBanned
      role
      suspendedAt
      banReason
      disputes {
        id
        orderRef
        status
        shoeBrand
        shoeModel
        servicePrice
        declaredMarketValue
        resolutionOutcome
        updatedAt
      }
    }
  }
`;

export const MY_DISPUTE_VIEW = gql`
  query MyDisputeView($orderRef: String!) {
    myDisputeView(orderRef: $orderRef) {
      id
      orderRef
      status
      payoutStatus
      shoeBrand
      shoeModel
      servicePrice
      declaredMarketValue
      counterpartyDisplayName
      inboundTracking {
        carrier
        trackingNumber
      }
      outboundTracking {
        carrier
        trackingNumber
      }
      resolutionOutcome
      timeline {
        event
        date
        publicNote
      }
      createdAt
      updatedAt
    }
  }
`;
