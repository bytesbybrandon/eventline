// A tool library: members reserve tools, the front desk hands them over and takes them back.
// An example written for frontline's landing page: it leaves one gap for each check frontline makes, on purpose.

system ToolLibrary {
  event-naming: kebab
}

actor Member { auth: session }
actor Librarian { auth: oauth }

context Lending {
  description: Reservations, loans, returns and repairs
  role: core

  boundary Tool(toolId)
  boundary Member(memberId)
  boundary Category(category)

  Librarian -> addTool(toolId: id, name: text, category: text, deposit: number) in Tool(toolId)
    @trigger(type=cli, name="toolctl")
    --[default]--> [tool-added { toolId, name, category, deposit }]

  readmodel ToolCatalogue(category: text) = [tool-added*(category)] => {
    toolId: id, name: text, category: text, deposit: number
  } @query(returns=list)
    @trigger(type=ui, name="CataloguePage", part="Tool list")
    @front.empty("No tools in this category yet.")

  Member -> suggestTool(name: text, category: text) in Category(category)
    @trigger(type=ui, name="CataloguePage", part="Suggest a tool")
    --[default]--> [tool-suggested { name, category }]

  readmodel ToolDetails(toolId: id) = [tool-added(toolId), tool-reserved*(toolId)] => {
    name: text, category: text, deposit: number, dueOn: date
  } @query(returns=one)
    @trigger(type=ui, name="ToolPage", part="Details")

  Member -> reserveTool(toolId: id, pickupOn: date, dueOn: date) in Tool(toolId)
    @trigger(type=ui, name="ToolPage", part="Reserve form") @eventual
    @front.message(DATES_INVALID="Choose a pickup day that is still to come.", TOOL_TAKEN="Someone else has this tool on those days.")
    on [tool-added(toolId), tool-reserved*(toolId) as taken, tool-handed-over*(memberId) as loans]
    from [ToolDetails(toolId)]
    --[pickupOn is in the past]--> reject DATES_INVALID
    --[taken overlaps pickupOn to dueOn]--> reject TOOL_TAKEN
    --[count(loans) >= 3]--> reject LOAN_LIMIT
    --[default]--> [tool-reserved { reservationId, toolId, name, memberId, pickupOn, dueOn }]

  readmodel MyLoans(memberId: id) = [tool-reserved*(memberId), loan-extended*(memberId)] => {
    reservationId: id, name: text, pickupOn: date, dueOn: date
  } @query(returns=list) @update(async)
    @trigger(type=ui, name="MyLoansPage", part="Loans")
    @front.empty("You have no tools out.")

  Member -> renewMembership(memberId: id) in Member(memberId)
    @trigger(type=ui, name="MyLoansPage", part="Renew button")
    --[default]--> [membership-renewed { memberId }]

  readmodel MemberStanding(memberId: id) = [tool-returned*(memberId)] => { lateReturns: number }
    @query(returns=one)

  readmodel LoanDetails(reservationId: id, toolId: id) = [tool-reserved(reservationId), tool-handed-over(reservationId)] => {
    name: text, pickupOn: date, dueOn: date
  } @query(returns=one)
    @trigger(type=ui, name="LoanPage", part="Loan")
    @trigger(type=ui, name="FrontDeskPage", part="Reservation")

  Member -> extendLoan(reservationId: id, toolId: id, dueOn: date) in Tool(toolId)
    @trigger(type=ui, name="LoanPage", part="Extend form")
    @front.message(TOOL_WANTED="Someone is waiting for this tool.", TOOL_BOOKED="Someone has booked this tool.")
    on [tool-reserved*(toolId) as waiting]
    --[waiting overlaps dueOn]--> reject TOOL_WANTED
    --[default]--> [loan-extended { reservationId, toolId, memberId, dueOn }]

  Librarian -> handOverTool(reservationId: id, toolId: id, depositTaken: boolean) in Tool(toolId)
    @trigger(type=ui, name="FrontDeskPage", part="Hand over button")
    @front.message(DEPOSIT_MISSING="Take the deposit before you hand over the tool.")
    --[!depositTaken]--> reject DEPOSIT_MISSING
    --[default]--> [tool-handed-over { reservationId, toolId, name, memberId, dueOn }]

  Librarian -> returnTool(reservationId: id, toolId: id, condition: text) in Tool(toolId)
    @trigger(type=ui, name="FrontDeskPage", part="Return button")
    --[default]--> [tool-returned { reservationId, toolId, name, memberId, condition }]

  Librarian -> reportDamage(toolId: id, note: text) in Tool(toolId)
    --[default]--> [damage-reported { toolId, category, note }]

  readmodel RepairQueue(category: text) = [damage-reported*(category)] => {
    toolId: id, name: text, note: text
  } @query(returns=list)
    @trigger(type=ui, name="RepairsPage", part="Queue")

  Librarian -> orderParts(category: text, parts: text) in Category(category)
    @trigger(type=ui, name="RepairsPage", part="Order form")
    --[default]--> [parts-ordered { category, parts }]
}

flow BorrowTool "A member finds a tool, reserves it and sees the loan" {
  ToolDetails, reserveTool, MyLoans
}
