(function () {
  "use strict";

  var LOTS = ["A", "B", "C", "D"];
  var PRICES = { A: 105, B: 85, C: 155, D: 95 };
  var ALLOC_ORDER = ["C", "B", "A", "D"];
  var ID_RE = /^[A-Z]\d$/;

  var state = {
    free: { A: 4, B: 3, C: 2, D: 5 },
    orders: {}, // id -> { qty, invoice }
    revenue: 0
  };
  var history = [];
  var redoStack = [];

  function snapshot() {
    return {
      free: { A: state.free.A, B: state.free.B, C: state.free.C, D: state.free.D },
      orders: JSON.parse(JSON.stringify(state.orders)),
      revenue: state.revenue
    };
  }

  function restore(snap) {
    state.free.A = snap.free.A;
    state.free.B = snap.free.B;
    state.free.C = snap.free.C;
    state.free.D = snap.free.D;
    state.orders = JSON.parse(JSON.stringify(snap.orders));
    state.revenue = snap.revenue;
  }

  function pushHistory() {
    history.push(snapshot());
    redoStack = [];
  }

  function release(id) {
    var o = state.orders[id];
    if (!o) return;
    var remaining = o.qty;
    for (var i = 0; i < ALLOC_ORDER.length && remaining > 0; i++) {
      var lot = ALLOC_ORDER[i];
      var take = Math.min(remaining, o.alloc[lot]);
      state.free[lot] += take;
      remaining -= take;
    }
  }

  // Try to allocate qty from free stock (expiry order C,B,A,D).
  // Returns { ok:true, alloc:{lot:units}, invoice:n } or { ok:false }.
  function tryAllocate(qty, extraReleased) {
    var free = {};
    LOTS.forEach(function (l) { free[l] = state.free[l]; });
    var alloc = { A: 0, B: 0, C: 0, D: 0 };
    var remaining = qty;
    for (var i = 0; i < ALLOC_ORDER.length && remaining > 0; i++) {
      var lot = ALLOC_ORDER[i];
      var take = Math.min(remaining, free[lot]);
      alloc[lot] = take;
      free[lot] -= take;
      remaining -= take;
    }
    if (remaining > 0) return { ok: false };
    var subtotal = 0;
    LOTS.forEach(function (l) { subtotal += alloc[l] * PRICES[l]; });
    var invoice;
    if (qty >= 5) {
      invoice = Math.round(subtotal * 0.9); // halves up for positive values
    } else {
      invoice = subtotal;
    }
    return { ok: true, alloc: alloc, invoice: invoice };
  }

  function showError() {
    document.getElementById("result").textContent = "Error";
  }

  function render() {
    var parts = LOTS.map(function (l) { return state.free[l]; }).join(",");
    var ids = Object.keys(state.orders).sort();
    var ordersStr;
    if (ids.length === 0) {
      ordersStr = "-";
    } else {
      ordersStr = ids.map(function (id) {
        var o = state.orders[id];
        return id + ":" + o.qty + ":" + o.invoice;
      }).join(",");
    }
    document.getElementById("result").textContent =
      parts + "|" + state.revenue + "|" + ordersStr;
  }

  function doSave() {
    var rawId = document.getElementById("order").value;
    var id = rawId.trim().toUpperCase();
    if (!ID_RE.test(id)) { showError(); return; }
    var qtyInput = document.getElementById("qty");
    var qty = qtyInput.valueAsNumber;
    if (!Number.isInteger(qty) || qty < 1 || qty > 14) { showError(); return; }

    // Tentatively release old order's units, then allocate.
    var old = state.orders[id];
    var freeCopy = { A: state.free.A, B: state.free.B, C: state.free.C, D: state.free.D };
    if (old) {
      LOTS.forEach(function (l) { freeCopy[l] += old.alloc[l]; });
    }
    var alloc = { A: 0, B: 0, C: 0, D: 0 };
    var remaining = qty;
    for (var i = 0; i < ALLOC_ORDER.length && remaining > 0; i++) {
      var lot = ALLOC_ORDER[i];
      var take = Math.min(remaining, freeCopy[lot]);
      alloc[lot] = take;
      freeCopy[lot] -= take;
      remaining -= take;
    }
    if (remaining > 0) { showError(); return; } // atomic reject

    pushHistory();
    if (old) release(id);
    LOTS.forEach(function (l) { state.free[l] = freeCopy[l]; });
    var subtotal = 0;
    LOTS.forEach(function (l) { subtotal += alloc[l] * PRICES[l]; });
    var invoice = qty >= 5 ? Math.round(subtotal * 0.9) : subtotal;
    state.orders[id] = { qty: qty, invoice: invoice, alloc: alloc };
    render();
  }

  function doCancel() {
    var id = document.getElementById("order").value.trim().toUpperCase();
    if (!state.orders[id]) { showError(); return; }
    pushHistory();
    release(id);
    delete state.orders[id];
    render();
  }

  function doShip() {
    var id = document.getElementById("order").value.trim().toUpperCase();
    if (!state.orders[id]) { showError(); return; }
    pushHistory();
    state.revenue += state.orders[id].invoice;
    delete state.orders[id]; // units already reserved; permanently consumed
    render();
  }

  function doUndo() {
    if (history.length === 0) { showError(); return; }
    redoStack.push(snapshot());
    restore(history.pop());
    render();
  }

  function doRedo() {
    if (redoStack.length === 0) { showError(); return; }
    history.push(snapshot());
    restore(redoStack.pop());
    render();
  }

  document.getElementById("save").addEventListener("click", doSave);
  document.getElementById("cancel").addEventListener("click", doCancel);
  document.getElementById("ship").addEventListener("click", doShip);
  document.getElementById("undo").addEventListener("click", doUndo);
  document.getElementById("redo").addEventListener("click", doRedo);

  render();
})();
