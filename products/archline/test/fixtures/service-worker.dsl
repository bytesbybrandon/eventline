system SvcApp { }

actor User { auth: session }
service UserCreator { kind: internal }

User -> CreateUser(id)
  --[default]--> [user-created { id }]

user-created { id }
  -> UserCreator -> SendWelcome(id)

orphan-event { id }
  -> [orphan-handled { id }]
