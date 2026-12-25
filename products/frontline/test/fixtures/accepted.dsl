actor Customer { auth: session }
Customer -> openInvoice(amount: number)
  @trigger(type=ui, name="InvoicesPage", part="Open")
  @returns(invoice-closed)
  @accept(rule="unknown-return", reason="closed comes later")
  --[default]--> [invoice-opened { amount }]
