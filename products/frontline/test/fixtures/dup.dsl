actor Customer { auth: session }
context A {
  Customer -> openInvoice(amount: number)
    @front.message(AMOUNT_INVALID="first")
    --[bad]--> reject AMOUNT_INVALID
    --[default]--> [invoice-opened { amount }]
  Customer -> openInvoice(amount: number)
    @front.message(OTHER="second")
    --[default]--> [invoice-opened { amount }]
  readmodel Inv(amount: number) = [invoice-opened(amount)] => { amount: number }
    @front.message(X="on a view")
}
