get('calculate').onclick = () => {
  const miles = get('miles').valueAsNumber;
  const rate = get('rate').valueAsNumber;
  show(miles >= 0 && rate >= 0 && Number.isFinite(miles * rate) ? Math.round(miles * rate) : 'Invalid');
};
get('clear').onclick = () => {
  get('miles').value = get('rate').value = '';
  show('Draft');
};
