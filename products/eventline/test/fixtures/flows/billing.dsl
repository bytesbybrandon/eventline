context Billing {
  publishes: card-charged

  policy ChargeOrders = from [OrdersToCharge] -> payments -> chargeCard(cartId)

  payments -> chargeCard(cartId)
    --[default]--> [card-charged { cartId }]

  card-charged { cartId } -> mailer -> sendReceipt(cartId)
}
