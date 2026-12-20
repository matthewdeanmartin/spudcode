const invoices = new Map();
function update(remove) {
  const id = get('id').value.trim();
  const amount = get('cents').valueAsNumber;
  if (remove) invoices.delete(id);
  else if (id && amount > 0) invoices.set(id, amount);
  show(invoices.size + '/' + [...invoices.values()].reduce((sum, value) => sum + value, 0));
}
get('save').onclick = () => update(false);
get('remove').onclick = () => update(true);
