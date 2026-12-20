get('split').onclick = () => {
  const amount = get('cents').valueAsNumber;
  const n = get('people').valueAsNumber;
  if (!Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(n) || n < 1) return show('Invalid');
  if (n > 100000) return show('Use at most 100,000 people');
  const share = Math.floor(amount / n);
  show(Array.from({length:n}, (_, i) => share + Number(i < amount % n)).join(','));
};
