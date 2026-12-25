// What frontline would read from each model, written out by hand for the mock. Nothing here is parsed.
// `at` is text found in the .dsl file, so every link to a line follows the file.
// A parameter's third value says where it is filled from: the session, the page's key or the row. Without one, a person types it.
// Rows are sample data invented for the mock, because a model holds none.
// `front` is what frontline itself would save: refusal messages, empty states and layout choices.

export const MODELS = {
  billing: {
    file: 'billing.dsl',
    system: 'BillingPlatform',
    els: {
      openInvoice: {
        kind: 'command', actor: 'Customer', at: '-> openInvoice(', screen: 'InvoicesPage', events: 'invoice-opened',
        params: [['accountId', 'id', 'session'], ['amount', 'number', '', '1240']], rejects: ['AMOUNT_INVALID'],
      },
      refundInvoice: {
        kind: 'command', actor: 'Admin', at: '-> refundInvoice(', suggest: 'BillingAdminPage', part: 'Refund form', events: 'invoice-refunded',
        params: [['invoiceId', 'id', '', 'inv-2041'], ['amount', 'number', '', '310']], rejects: ['ALREADY_REFUNDED'],
      },
      InvoiceStatus: {
        kind: 'readmodel', at: 'readmodel InvoiceStatus(', suggest: 'InvoicesPage', part: 'Status', returns: 'one',
        fields: [['state', 'text']], rows: [{ state: 'open' }],
      },
      OverdueInvoices: {
        kind: 'readmodel', at: 'readmodel OverdueInvoices(', suggest: 'BillingAdminPage', part: 'Overdue list', returns: 'list', guessedList: true,
        fields: [['invoiceId', 'id'], ['daysLate', 'number']],
        rows: [{ invoiceId: 'inv-1987', daysLate: '31' }, { invoiceId: 'inv-2003', daysLate: '18' }, { invoiceId: 'inv-2016', daysLate: '6' }],
      },
    },
    screens: [
      { id: 'InvoicesPage', actor: 'Customer', layout: 'split', parts: ['openInvoice', 'InvoiceStatus'] },
      { id: 'BillingAdminPage', actor: 'Admin', layout: 'split', parts: ['OverdueInvoices', 'refundInvoice'] },
    ],
    front: { messages: {}, empty: {}, stale: [] },
  },

  'tool-library': {
    file: 'tool-library.dsl',
    system: 'ToolLibrary',
    els: {
      ToolCatalogue: {
        kind: 'readmodel', at: 'readmodel ToolCatalogue(', screen: 'CataloguePage', returns: 'list', layout: 'cards', opens: 'ToolPage', filter: ['category', 'text'],
        fields: [['toolId', 'id'], ['name', 'text'], ['category', 'text'], ['deposit', 'number']],
        rows: [
          { toolId: 't-014', name: 'Tile cutter', category: 'Floors', deposit: '40' },
          { toolId: 't-022', name: 'Post hole digger', category: 'Garden', deposit: '60' },
          { toolId: 't-031', name: 'Wallpaper steamer', category: 'Decorating', deposit: '25' },
          { toolId: 't-008', name: 'Hedge trimmer', category: 'Garden', deposit: '45' },
          { toolId: 't-045', name: 'Floor sander', category: 'Floors', deposit: '90' },
          { toolId: 't-019', name: 'Pipe wrench', category: 'Plumbing', deposit: '15' },
        ],
      },
      ToolDetails: {
        kind: 'readmodel', at: 'readmodel ToolDetails(', screen: 'ToolPage', returns: 'one',
        fields: [['name', 'text'], ['category', 'text'], ['deposit', 'number'], ['dueOn', 'date']],
        rows: [{ name: 'Tile cutter', category: 'Floors', deposit: '40', dueOn: '4 Jan 2027' }],
      },
      reserveTool: {
        kind: 'command', actor: 'Member', at: '-> reserveTool(', screen: 'ToolPage', events: 'tool-reserved',
        params: [['toolId', 'id', 'page'], ['pickupOn', 'date', '', '2027-01-08'], ['dueOn', 'date', '', '2027-01-11']],
        rejects: ['DATES_INVALID', 'TOOL_TAKEN', 'LOAN_LIMIT'],
      },
      MyLoans: {
        kind: 'readmodel', at: 'readmodel MyLoans(', screen: 'MyLoansPage', returns: 'list', async: true,
        fields: [['reservationId', 'id'], ['toolId', 'id'], ['name', 'text'], ['pickupOn', 'date'], ['dueOn', 'date']],
        rows: [
          { reservationId: 'r-118', toolId: 't-014', name: 'Tile cutter', pickupOn: '8 Jan 2027', dueOn: '11 Jan 2027' },
          { reservationId: 'r-097', toolId: 't-008', name: 'Hedge trimmer', pickupOn: '2 Jan 2027', dueOn: '9 Jan 2027' },
        ],
      },
      extendLoan: {
        kind: 'command', actor: 'Member', at: '-> extendLoan(', screen: 'MyLoansPage', row: 'MyLoans', events: 'loan-extended',
        params: [['reservationId', 'id', 'row'], ['toolId', 'id', 'row'], ['dueOn', 'date', '', '2027-01-15']], rejects: ['TOOL_WANTED'],
      },
      cancelReservation: {
        kind: 'command', actor: 'Member', at: '-> cancelReservation(', screen: 'MyLoansPage', row: 'MyLoans', events: 'reservation-cancelled',
        params: [['reservationId', 'id', 'row'], ['toolId', 'id', 'row']], rejects: ['ALREADY_HANDED_OVER'],
      },
      MemberStanding: {
        kind: 'readmodel', at: 'readmodel MemberStanding(', suggest: 'MyLoansPage', part: 'Standing', returns: 'one',
        fields: [['lateReturns', 'number']], rows: [{ lateReturns: '1' }],
      },
      PickupsToday: {
        kind: 'readmodel', at: 'readmodel PickupsToday(', screen: 'FrontDeskPage', returns: 'list', filter: ['pickupOn', 'date', '2027-01-08'],
        fields: [['reservationId', 'id'], ['toolId', 'id'], ['name', 'text'], ['deposit', 'number']],
        rows: [
          { reservationId: 'r-118', toolId: 't-014', name: 'Tile cutter', deposit: '40', stage: 1 },
          { reservationId: 'r-121', toolId: 't-031', name: 'Wallpaper steamer', deposit: '25' },
        ],
      },
      handOverTool: {
        kind: 'command', actor: 'Librarian', at: '-> handOverTool(', screen: 'FrontDeskPage', row: 'PickupsToday', events: 'tool-handed-over',
        params: [['reservationId', 'id', 'row'], ['toolId', 'id', 'row'], ['depositTaken', 'boolean', '', 'yes']], rejects: ['DEPOSIT_MISSING'],
      },
      LoansOut: {
        kind: 'readmodel', at: 'readmodel LoansOut(', screen: 'FrontDeskPage', returns: 'list', filter: ['dueOn', 'date', '2027-01-11'],
        fields: [['reservationId', 'id'], ['toolId', 'id'], ['name', 'text'], ['dueOn', 'date']],
        rows: [
          { reservationId: 'r-118', toolId: 't-014', name: 'Tile cutter', dueOn: '11 Jan 2027', stage: 2 },
          { reservationId: 'r-102', toolId: 't-045', name: 'Floor sander', dueOn: '11 Jan 2027' },
        ],
      },
      returnTool: {
        kind: 'command', actor: 'Librarian', at: '-> returnTool(', screen: 'FrontDeskPage', row: 'LoansOut', events: 'tool-returned',
        params: [['reservationId', 'id', 'row'], ['toolId', 'id', 'row'], ['condition', 'text', '', 'Good']], rejects: [],
      },
      reportDamage: {
        kind: 'command', actor: 'Librarian', at: '-> reportDamage(', suggest: 'RepairsPage', part: 'Report form', events: 'damage-reported',
        params: [['toolId', 'id', '', 't-022'], ['note', 'text', '', 'Handle is loose']], rejects: [],
      },
      RepairQueue: {
        kind: 'readmodel', at: 'readmodel RepairQueue(', screen: 'RepairsPage', returns: 'list', filter: ['category', 'text'],
        fields: [['toolId', 'id'], ['name', 'text'], ['condition', 'text']],
        rows: [{ toolId: 't-008', name: 'Hedge trimmer', condition: 'Blade is dull' }, { toolId: 't-019', name: 'Pipe wrench', condition: 'Jaw slips' }],
      },
      finishRepair: {
        kind: 'command', actor: 'Librarian', at: '-> finishRepair(', screen: 'RepairsPage', row: 'RepairQueue', events: 'repair-finished',
        params: [['toolId', 'id', 'row'], ['note', 'text', '', 'New blade']], rejects: [],
      },
    },
    screens: [
      { id: 'CataloguePage', actor: 'Member', parts: ['ToolCatalogue'] },
      { id: 'ToolPage', actor: 'Member', layout: 'split', from: 'CataloguePage', parts: ['ToolDetails', 'reserveTool'] },
      { id: 'MyLoansPage', actor: 'Member', parts: ['MyLoans', 'MemberStanding'] },
      { id: 'FrontDeskPage', actor: 'Librarian', parts: ['PickupsToday', 'LoansOut'] },
      { id: 'RepairsPage', actor: 'Librarian', parts: ['RepairQueue', 'reportDamage'] },
    ],
    flow: {
      name: 'BorrowTool',
      at: 'flow BorrowTool',
      steps: ['ToolDetails', 'reserveTool', 'PickupsToday', 'handOverTool', 'LoansOut', 'returnTool'],
      stops: [
        { screen: 'ToolPage', press: 'reserveTool' },
        { screen: 'FrontDeskPage', press: 'handOverTool' },
        { screen: 'FrontDeskPage', press: 'returnTool' },
      ],
    },
    front: {
      messages: {
        DATES_INVALID: 'Pick a pickup day from today onwards.',
        TOOL_TAKEN: 'Someone has this tool on those days. Try other dates.',
        TOOL_WANTED: 'Another member is waiting for this tool, so it is due back on time.',
        ALREADY_HANDED_OVER: 'You already have this tool. Bring it back to the desk instead.',
        DEPOSIT_MISSING: 'Take the deposit first, then hand the tool over.',
      },
      empty: {
        ToolCatalogue: 'No tools in this category yet. Clear the category to see them all.',
        MyLoans: 'You have no loans. Find a tool in the catalogue.',
        PickupsToday: 'Nobody is picking up a tool on this day.',
        LoansOut: 'No tools are due back on this day.',
      },
      stale: [{ screen: 'MyLoansPage', part: 'MyLoans', name: 'renewLoan', now: 'extendLoan' }],
    },
  },
};
