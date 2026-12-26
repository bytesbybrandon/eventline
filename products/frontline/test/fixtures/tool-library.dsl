// A tool library: members reserve tools, the front desk hands them over and takes them back.
// The frontline mock's tool library (specs/068-frontline/mocks/models/tool-library.dsl) with the layout facts the mock draws it with.

system ToolLibrary {
  event-naming: kebab
}

actor Member { auth: session }
actor Librarian { auth: oauth }

context Lending {
  description: Reservations, loans, returns and repairs
  role: core

  boundary Tool(toolId)

  Librarian -> addTool(toolId: id, name: text, category: text, deposit: number) in Tool(toolId)
    @trigger(type=cli, name="toolctl")
    --[default]--> [tool-added { toolId, name, category, deposit }]

  readmodel ToolCatalogue(category: text) = [tool-added*(category)] => {
    toolId: id, name: text, category: text, deposit: number
  } @query(returns=list)
    @trigger(type=ui, name="CataloguePage", part="Tool list") @front.cards @front.opens("ToolPage")

  readmodel ToolDetails(toolId: id) = [tool-added(toolId), tool-reserved*(toolId)] => {
    name: text, category: text, deposit: number, dueOn: date
  } @query(returns=one)
    @trigger(type=ui, name="ToolPage", part="Details")

  Member -> reserveTool(toolId: id, pickupOn: date, dueOn: date) in Tool(toolId)
    @trigger(type=ui, name="ToolPage", part="Reserve form") @front.aside
    on [tool-added(toolId), tool-reserved*(toolId) as taken, tool-handed-over*(memberId) as loans]
    from [ToolDetails(toolId) as tool]
    --[pickupOn is in the past]--> reject DATES_INVALID
    --[taken overlaps pickupOn to dueOn]--> reject TOOL_TAKEN
    --[count(loans) >= 3]--> reject LOAN_LIMIT
    --[default]--> [tool-reserved { reservationId, toolId, name, memberId, deposit, pickupOn, dueOn }]

  readmodel MyLoans(memberId: id) = [tool-reserved*(memberId), loan-extended*(memberId)] => {
    reservationId: id, toolId: id, name: text, pickupOn: date, dueOn: date
  } @query(returns=list) @update(async)
    @trigger(type=ui, name="MyLoansPage", part="Loans") @front.session(memberId)

  Member -> extendLoan(reservationId: id, toolId: id, dueOn: date) in Tool(toolId)
    @trigger(type=ui, name="MyLoansPage", part="Extend button")
    on [tool-reserved*(toolId) as waiting]
    --[waiting overlaps dueOn]--> reject TOOL_WANTED
    --[default]--> [loan-extended { reservationId, toolId, memberId, dueOn }]

  Member -> cancelReservation(reservationId: id, toolId: id) in Tool(toolId)
    @trigger(type=ui, name="MyLoansPage", part="Cancel button")
    on [tool-handed-over*(reservationId) as handed]
    --[count(handed) > 0]--> reject ALREADY_HANDED_OVER
    --[default]--> [reservation-cancelled { reservationId, toolId }]

  readmodel MemberStanding(memberId: id) = [tool-returned*(memberId)] => { lateReturns: number }

  readmodel PickupsToday(pickupOn: date) = [tool-reserved*(pickupOn)] => {
    reservationId: id, toolId: id, name: text, deposit: number
  } @query(returns=list)
    @trigger(type=ui, name="FrontDeskPage", part="Pickups")

  Librarian -> handOverTool(reservationId: id, toolId: id, depositTaken: boolean) in Tool(toolId)
    @trigger(type=ui, name="FrontDeskPage", part="Hand over button")
    from [PickupsToday(pickupOn)]
    --[!depositTaken]--> reject DEPOSIT_MISSING
    --[default]--> [tool-handed-over { reservationId, toolId, name, memberId, dueOn }]

  readmodel LoansOut(dueOn: date) = [tool-handed-over*(dueOn)] => {
    reservationId: id, toolId: id, name: text, dueOn: date
  } @query(returns=list)
    @trigger(type=ui, name="FrontDeskPage", part="Loans out")

  Librarian -> returnTool(reservationId: id, toolId: id, condition: text) in Tool(toolId)
    @trigger(type=ui, name="FrontDeskPage", part="Return button")
    from [LoansOut(dueOn)]
    --[default]--> [tool-returned { reservationId, toolId, name, memberId, condition }]

  Librarian -> reportDamage(toolId: id, note: text) in Tool(toolId)
    --[default]--> [damage-reported { toolId, note }]

  readmodel RepairQueue(category: text) = [tool-returned*(category), damage-reported*(category)] => {
    toolId: id, name: text, condition: text
  } @query(returns=list)
    @trigger(type=ui, name="RepairsPage", part="Queue")

  Librarian -> finishRepair(toolId: id, note: text) in Tool(toolId)
    @trigger(type=ui, name="RepairsPage", part="Finish button")
    from [RepairQueue(category)]
    --[default]--> [repair-finished { toolId, note }]
}

flow BorrowTool "A member borrows a tool and brings it back" {
  ToolDetails, reserveTool, PickupsToday, handOverTool, LoansOut, returnTool
}
