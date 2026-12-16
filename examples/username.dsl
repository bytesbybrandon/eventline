actor user
event username-claimed { username, userId }
boundary Username(username)

user -> claimUsername(username, userId) in Username(username) @conflict(retry=1)
  on [username-claimed*(username)]
  --[count(username-claimed) > 0]--> reject TAKEN
  --[default]--> [username-claimed { username, userId }]
