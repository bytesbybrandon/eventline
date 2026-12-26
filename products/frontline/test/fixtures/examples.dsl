system Workshop {
}

actor Clerk { auth: session }

context Tools {
  boundary Tool(toolId)

  Clerk -> addTool(toolId: id, name: text, boughtOn: date, insured: boolean, deposit: number) in Tool(toolId)
    @trigger(type=ui, name="ToolsPage")
    --[no name]--> reject NAME_MISSING
    --[default]--> [tool-added { toolId, name, deposit, boughtOn }]
    scenario "The clerk adds a drill" {
      given [tool-added { toolId: "t1", name: "Saw <b>& \"co\"</b>", deposit: 20 }]
      when addTool(toolId: "t2", name: "Drill \"9000\"", boughtOn: 2026-03-05, insured: true)
      then [tool-added { toolId: "t2", name: "Drill", deposit: 35, boughtOn: 2026-03-05 }]
    }
    scenario "No name is given" {
      given [tool-added { toolId: "t1", name: "Saw again", deposit: 99 }, tool-renamed { toolId: "t1", name: "Handsaw" }]
      when addTool(toolId: "t3", deposit: 5)
      then reject NAME_MISSING
    }
    scenario "In words" {
      Given a clerk called Prose
      When they add a tool
    }

  Clerk -> renameTool(toolId: id, name: text) in Tool(toolId)
    @trigger(type=ui, name="ToolsPage")
    on [tool-added(toolId)]
    --[default]--> [tool-renamed { toolId, name }]
    scenario "The clerk renames the drill" {
      given [tool-added { toolId: "t2", name: "Drill" }]
      when renameTool(toolId: "t2", name: "Drill two")
      then [tool-renamed { toolId: "t2", name: "Drill two" }]
    }

  readmodel AllTools() = [tool-renamed*, tool-added*] => { toolId: id, name: text, deposit: sum(deposit), boughtOn: date }
    @query(returns=list)
    @trigger(type=ui, name="ToolsPage")

  readmodel Names() = [tool-renamed*, tool-added*] => { toolId: id, name: text }
    @query(returns=list)
    @trigger(type=ui, name="NamesPage")

  readmodel OneTool(toolId: id) = [tool-added(toolId)] => { name: text, deposit: number, boughtOn: date, repairs: count(tool-added) }
    @query(returns=one)
    @trigger(type=ui, name="ToolPage")
}
