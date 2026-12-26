// One model with every place completion knows (spec 079), and every rule-free way to write it.
system Library {
  external: stripe (payments)
}

actor Member { auth: session }
actor Librarian { auth: session }
service Mailer { team: notices, kind: worker }
worker waitlist-worker { concurrency: 2 }
boundary Loan(toolId)
boundary Account(memberId)

event tool-reserved { toolId, memberId, at } @tags(tool: toolId, member: memberId)
event tool-returned { toolId, memberId }

Member -> reserveTool(toolId: id, memberId: id, note?: text) in Loan(toolId) @note("one at a time")
  on [tool-reserved*(#tool: toolId) as holds, tool-returned*(toolId), tool-reserved*(#member: memberId) as mine]
  from [MyLoans(memberId) @strong as loans]
  --[count(mine) >= 5]--> reject LOAN_LIMIT
  --[count(holds) > count(tool-returned)]--> reject TAKEN
  --[always]--> [reservation-tried { toolId, memberId }]
  --[default]--> [tool-reserved { toolId, memberId, at: clock.wall() }]

scenario "a free tool" {
  given [tool-returned { toolId: 1 }]
  when reserveTool(toolId: 1, memberId: 2)
  then [tool-reserved { toolId: 1 }]
}

scenario "too many" {
  given [tool-reserved { memberId: 2 }]
  when reserveTool(toolId: 1, memberId: 2)
  then reject LOAN_LIMIT
}

Librarian -> returnTool(toolId: id, memberId: id) in Loan(toolId) @trigger(type=ui, name="Returns desk")
  on [tool-reserved*(toolId)]
  --[count(tool-reserved) == 0]--> reject NOT_OUT
  --[default]--> [tool-returned { toolId, memberId }]

readmodel MyLoans(memberId: id, filter: list[text]) = [
  tool-reserved*(memberId),
  tool-returned*(memberId)
] => { toolId, at }

context Notices {
  description: Messages to members
  publishes: notice-sent, notice-failed

  boundary Notice(noticeId)

  Mailer -> sendNotice(noticeId: id, memberId: id) in Notice(noticeId)
    --[the address is unknown]--> [notice-failed { noticeId }]
    --[default]--> [notice-sent { noticeId, memberId }]

  tool-returned { toolId, memberId }
    --[someone waits]--> waitlist-worker -> sendNotice(toolId, memberId)
    --[default]--> Mailer -> sendNotice(toolId, memberId)

  policy Remind = every 1 days
    from [MyLoans(memberId)]
    -> Mailer -> sendNotice(memberId)
}

policy Welcome = tool-reserved { toolId } -> Mailer -> sendNotice(toolId)

tool-reserved from [MyLoans] -> waitlist-worker -> sendNotice(toolId)

Librarian -> audit(noticeId: id) in Notices.Notice(noticeId)
  --[default]--> [audited { noticeId }]

flow Reserve "A member takes a tool" {
  reserveTool, MyLoans, Remind, sendNotice
}
