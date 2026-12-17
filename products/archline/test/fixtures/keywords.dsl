// Both read model keywords, and a policy that starts from a read model with the word readmodel.
actor User

User -> addItem(listId: id, item: text)
  --[default]--> [item-added { listId, item }]

view ListItems(listId: id) = [item-added*(listId)] => { items: list }
readmodel ItemCount(listId: id) = [item-added*(listId)] => { count: number }

readmodel from [ItemCount(listId)]
  -> counter -> recount(listId)
