'use strict';
// Version 2 changes the public brief only. Both versions use the same scoring journeys.
module.exports=function brief(returns=false){
  return `Build an offline warehouse desk. Reserve units for orders, then cancel or ship them${returns?' and process returns':''}.

Controls (exact HTML IDs)
- Visible labeled inputs order (text) and qty (number), and visible output result.
- Always enabled buttons save, cancel, ship, undo, redo${returns?', refund':''}.
- Act only on clicks. Never modify either input.

Starting inventory
Lot                 A   B   C   D
Free units          4   3   2   5
Unit price (cents) 105  85 155  95

Rules
- Trim and uppercase the order ID. Require one ASCII letter followed by one digit.
- For save${returns?' and refund':''}, accept numeric integer quantities 1 through 14 regardless of spelling.
- Save creates or replaces a reservation. Release this ID's old units first, even if the quantity is unchanged. Take as many free units as possible from C, then B, A, D. Leave other orders alone.
- Invoice each order separately. At 5 or more units charge 90% of the subtotal rounded once to integer cents, halves up. Otherwise charge full price.
- Cancel releases exactly this order's lots. Ship consumes its reserved units and adds its invoice to revenue. Both ignore qty, remove the active order and allow ID reuse.
${returns?`
Refunds
- Return shipped units for this ID to their original lots. Subtract their allocated cents from revenue. Leave active reservations alone.
- Keep unreturned units across ID reuse. Take the newest shipment first and reverse allocation order within each shipment. A refund may span shipments.
- At shipment record each unit's full price if undiscounted. Otherwise floor each unit's 90% price, then give one remaining cent per unit in original allocation order until the invoice balances. Never recompute discounts on return.
`:''}
History and errors
- Each successful save (even identical), cancel${returns?', ship or refund':' or ship'} adds one history entry and clears redo.
- Undo and redo ignore inputs and restore one complete state at a time, including inventory, orders, revenue${returns?' and unreturned units with their cents':''}.
- Show only Error for invalid required input, missing orders, insufficient stock${returns?', excess returns':''} or empty undo/redo. Preserve all state and history on failure.

Output
Initially and after every success show free counts A,B,C,D | revenue in cents | active orders sorted by ID. Use commas within lists and no spaces. Each order is ID:quantity:invoiceCents. Use - for no orders.

Worked example
Initial → 4,3,2,5|0|-
Save x1 with qty 5 → 4,0,0,5|0|X1:5:509
Ship x1 → 4,0,0,5|509|-${returns?`
The five units C,C,B,B,B cost 565 before discount. The invoice is 509. Floors give 139,139,76,76,76. Add the remaining three cents to the first three units to get 140,140,77,76,76.
Refund 1 for X1 → 4,1,0,5|433|- (the last B returns for 76 cents)`:''}`;
};
