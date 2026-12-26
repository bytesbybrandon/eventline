// eventline's starter model, shown to a browser with no saved project (spec 078 FR-018); test/starter.test.ts compares it with the original.
export const STARTER = `system Shop {
  data-classification: pii
}
actor Customer { auth: session }
boundary Cart(cartId)

// A command asks. The guards on its edges decide which events are recorded.
Customer -> addItem(cartId, sku) in Cart(cartId)
on [cart-opened(cartId)]
  --[outOfStock(sku)]--> [item-rejected { cartId, sku }]
  --[default]--> [
    item-added { cartId, sku, addedAt: clock.wall() }
  ]

Customer -> checkout(cartId) in Cart(cartId)
on [item-added*(cartId)]
  --[default]--> [
    order-placed { cartId, placedAt: clock.wall() }
  ]

// A read model is a fold over events. It answers questions without asking the commands.
readmodel CartSummary(cartId) = [item-added*(cartId)] => {
  items: count(item-added*(cartId))
}

// A policy watches an event and issues the next command.
order-placed { cartId }
  -> fulfilment-worker -> shipOrder(cartId)
`;
