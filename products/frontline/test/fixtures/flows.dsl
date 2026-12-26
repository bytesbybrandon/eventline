// Spec 080 FR-001 to FR-007: one flow for each case a flow's stops can meet.
system Desk { event-naming: kebab }
actor Agent { auth: session }
actor Lead { auth: session }
service Bot { kind: worker }

context Tickets {
  boundary Ticket(ticketId)

  Agent -> openTicket(ticketId: id, subject: text) in Ticket(ticketId)
    @trigger(type=ui, name="InboxPage", part="New ticket")
    --[subject is empty]--> reject SUBJECT_MISSING
    --[default]--> [ticket-opened { ticketId, subject, queueId }]
    --[always]--> [attempt-logged { ticketId, attemptId }]

  Agent -> closeTicket(ticketId: id) in Ticket(ticketId)
    @trigger(type=ui, name="InboxPage", part="Close button")
    @trigger(type=ui, name="TicketPage", part="Close button")
    --[default]--> [ticket-closed { ticketId }]

  Agent -> lockTicket(ticketId: id) in Ticket(ticketId)
    @trigger(type=ui, name="TicketPage", part="Lock button")
    --[free]--> [ticket-locked { ticketId }]
    --[locked]--> reject ALREADY_LOCKED

  Lead -> importTickets(fileId: id) in Ticket(fileId)
    @trigger(type=cli, name="deskctl")
    --[default]--> [tickets-imported { fileId }]

  Bot -> sweepTickets(day: date) in Ticket(day)
    --[default]--> [tickets-swept { day }]

  Lead -> mergeTickets(ticketId: id, intoId: id) in Ticket(ticketId)
    --[default]--> [tickets-merged { ticketId, intoId }]

  readmodel Inbox(status: text) = [ticket-opened*] => { ticketId: id, subject: text } @query(returns=list)
    @trigger(type=ui, name="InboxPage", part="Tickets")

  readmodel TicketDetails(ticketId: id) = [ticket-opened(ticketId)] => { subject: text, customerId: id } @query(returns=one)
    @trigger(type=ui, name="TicketPage", part="Details")

  readmodel Audit(attemptId) = [attempt-logged(attemptId)] => { ticketId: id } @query(returns=one)
    @trigger(type=ui, name="AuditPage", part="Attempt")

  readmodel QueueLoad(queueId: id) = [ticket-opened*(queueId)] => { open: number } @query(returns=one)

  readmodel OpenCount(ticketId: id) = [ticket-opened(ticketId)] => { open: number } @projection

  readmodel Reply(replyId: id) = [reply-drafted(replyId)] => { body: text } @query(returns=one)
    @trigger(type=ui, name="ReplyPage", part="Reply")

  policy Draft = ticket-opened { ticketId } -> drafter -> [reply-drafted { ticketId, replyId }]
  policy Alert = ticket-closed { ticketId } -> mailer -> sendMail(ticketId, mailId)

  readmodel Shared(ticketId: id) = [ticket-opened(ticketId)] => { subject: text } @query(returns=one)
}

context Mail {
  boundary Mail(mailId)
  readmodel Shared(mailId: id) = [mail-sent(mailId)] => { subject: text } @query(returns=one)
  readmodel SentMail(mailId: id) = [mail-sent(mailId)] => { subject: text } @query(returns=one)
    @trigger(type=ui, name="MailPage", part="Mail")
}

flow Handle "Open a ticket, look at it and close it" { Inbox, openTicket, TicketDetails, closeTicket }
flow Unattended "Work no person does" { sweepTickets, importTickets, Draft, sendMail, OpenCount }
flow Unclear "Names that lead nowhere" { nosuch, Shared, Tickets.Shared }
flow Either "One command, two screens" { closeTicket, lockTicket }
flow Keys "What each stop knows" { Inbox, Audit }
flow Passed "What a policy passes on" { openTicket, Draft, Reply, Alert, SentMail }
flow Logged "What a command records" { openTicket, Audit, QueueLoad }
