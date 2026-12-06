import { gql } from "@apollo/client";

export const MY_BAN_STATUS = gql`
  query MyBanStatus {
    myAccountStatus {
      isBanned
    }
  }
`;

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
      inFlightContracts {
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
        outboundLabelUrl
        outboundLabelStatus
        returnPackagingPhotos
        chatId
        canReturnShip
        returnMarkedShipped
        updatedAt
      }
    }
  }
`;

export const MY_WIND_DOWN_CONTRACT = gql`
  query MyWindDownContract($orderRef: String!) {
    myWindDownContract(orderRef: $orderRef) {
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
      outboundLabelUrl
      outboundLabelStatus
      returnPackagingPhotos
      chatId
      chatMessages {
        id
        senderId
        senderType
        content
        type
        createdAt
        metadata {
          price
          status
          title
          changeOrderType
        }
      }
      canReturnShip
      canRetryOutboundLabel
      canUploadReturnPhotos
      returnMarkedShipped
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
